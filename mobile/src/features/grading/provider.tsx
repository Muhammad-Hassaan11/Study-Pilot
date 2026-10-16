import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState, Platform } from "react-native";
import { useFoundation } from "../foundation/provider";
import { supabase } from "@/lib/supabase";
import {
  emptyGrading,
  parseGrading,
  type GradingData,
  type GradingChange,
} from "./model";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  deviceTransaction,
  readDeviceAcademics,
} from "../courses/device-store";
import { gradingKey, applyGradingChange } from "./model";
import { cacheDomainSnapshot, readCachedDomain } from '@/lib/offline/cache';
import { refreshOfflineDomain, saveOfflineChange } from '@/lib/offline/sync-runtime';
import { onOfflineChange } from '@/lib/offline/sync-session';

type State = {
  data: GradingData;
  loading: boolean;
  ready: boolean;
  error: string;
};
type ContextValue = State & {
  refresh: () => Promise<void>;
  save: (change: GradingChange) => Promise<GradingData>;
};
const Context = createContext<ContextValue | null>(null);
export function GradingProvider({ children }: { children: ReactNode }) {
  const { account } = useFoundation();
  // A new provider on identity changes discards cached records and outstanding callbacks.
  return (
    <OwnedGrading
      key={account?.id ?? "signed-out"}
      owner={account?.id ?? ""}
      device={account?.kind === "device"}
    >
      {children}
    </OwnedGrading>
  );
}
function OwnedGrading({
  owner,
  device,
  children,
}: {
  owner: string;
  device: boolean;
  children: ReactNode;
}) {
  const [state, setState] = useState<State>({
    data: emptyGrading(owner),
    loading: !!owner,
    ready: false,
    error: "",
  });
  const alive = useRef(true);
  const sequence = useRef(0);
  const busy = useRef(false);
  const publish = useCallback((data: GradingData) => {
    if (alive.current)
      setState((old) => ({
        ...old,
        data,
        loading: false,
        ready: true,
        error: "",
      }));
  }, []);
  const refresh = useCallback(async () => {
    if (!owner || busy.current) return;
    const ticket = ++sequence.current;
    try {
      if (!device) {
        try {
          const cached = await readCachedDomain(owner, 'grading');
          if (cached && ticket === sequence.current) publish(parseGrading(cached, owner));
        } catch { /* An unreadable cache must not block a fresh cloud read. */ }
      }
      let data: GradingData;
      if (!device && Platform.OS!=='web') data=parseGrading(JSON.stringify(await refreshOfflineDomain(owner,'grading')),owner);
      else if (device) {
        await readDeviceAcademics(owner);
        data = parseGrading(
          await AsyncStorage.getItem(gradingKey(owner)),
          owner,
        );
      } else {
        if (!supabase) throw new Error("Account storage is unavailable.");
        const result = await supabase
          .from("mobile_grading")
          .select("document")
          .eq("owner", owner)
          .maybeSingle();
        if (result.error)
          throw new Error(
            "Grading could not be loaded. Check your connection and that the mobile grading migration is installed.",
          );
        data = parseGrading(
          result.data ? JSON.stringify(result.data.document) : null,
          owner,
        );
      }
      if (ticket === sequence.current) {
        publish(data);
        if (!device && Platform.OS==='web') void cacheDomainSnapshot(owner, 'grading', JSON.stringify(data), data.revision).catch(()=>{
          if(alive.current && ticket===sequence.current)setState(old=>({...old,error:'Grading loaded, but the offline copy could not be saved.'}));
        });
      }
    } catch (error) {
      if (alive.current && ticket === sequence.current)
        setState((old) => ({
          ...old,
          loading: false,
          error:
            error instanceof Error
              ? error.message
              : "Grading could not be loaded.",
        }));
    }
  }, [owner, device, publish]);
  useEffect(() => {
    const requestSequence = sequence;
    alive.current = true;
    void refresh();
    const listener = AppState.addEventListener("change", (value) => {
      if (value === "active") void refresh();
    });
    const reload = () => void refresh();
    if (Platform.OS === "web") {
      window.addEventListener("focus", reload);
      window.addEventListener("storage", reload);
    }
    return () => {
      alive.current = false;
      requestSequence.current++;
      listener.remove();
      if (Platform.OS === "web") {
        window.removeEventListener("focus", reload);
        window.removeEventListener("storage", reload);
      }
    };
  }, [refresh]);
  useEffect(()=>onOfflineChange((id,domain)=>{
    if(id!==owner||(domain&&domain!=='grading')||busy.current)return;
    const ticket=++sequence.current;
    void readCachedDomain(owner,'grading').then(raw=>{if(raw&&alive.current&&ticket===sequence.current)publish(parseGrading(raw,owner));}).catch(()=>{});
  }),[owner,publish]);
  async function save(change: GradingChange) {
    if (busy.current)
      throw new Error("Another change is saving. Please try again.");
    if (!owner || !alive.current)
      throw new Error("Your account changed. Reopen the course.");
    if (Platform.OS === "web" && !navigator.onLine)
      throw new Error(
        "You are offline. Your draft is kept here; reconnect before saving.",
      );
    busy.current = true;
    sequence.current++;
    try {
      let data: GradingData;
      if (!device && Platform.OS!=='web') data=parseGrading(JSON.stringify(await saveOfflineChange(owner,'grading',change)),owner);
      else if (device)
        data = await deviceTransaction(async () => {
          const academics = await readDeviceAcademics(owner);
          const current = parseGrading(
            await AsyncStorage.getItem(gradingKey(owner)),
            owner,
          );
          const next = applyGradingChange(
            current,
            change,
            academics,
          );
          await AsyncStorage.setItem(gradingKey(owner), JSON.stringify(next));
          return next;
        });
      else {
        if (!supabase) throw new Error("Account storage is unavailable.");
        const result = await supabase.rpc("mutate_mobile_grading", { change });
        if (result.error)
          throw new Error(
            result.error.code === "40001"
              ? "Your grading changed elsewhere. Reload saved data, review your draft, then save again."
              : "The change could not be saved. Your draft is kept here. Check your connection and retry.",
          );
        data = parseGrading(JSON.stringify(result.data), owner);
      }
      if (!alive.current)
        throw new Error("Your account changed. Reopen your grading.");
      publish(data);
      if (!device && Platform.OS==='web') void cacheDomainSnapshot(owner, 'grading', JSON.stringify(data), data.revision).catch(()=>{
        if(alive.current)setState(old=>({...old,error:'Grading saved online, but the offline copy could not be updated.'}));
      });
      return data;
    } finally {
      busy.current = false;
    }
  }
  return (
    <Context.Provider value={{ ...state, refresh, save }}>
      {children}
    </Context.Provider>
  );
}
export function useGrading() {
  const value = useContext(Context);
  if (!value) throw new Error("GradingProvider is missing.");
  return value;
}
