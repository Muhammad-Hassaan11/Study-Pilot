import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Field, Notice, Touch, Txt } from '@/components/ui';
import { pickFiles, pickPhotos } from '@/features/lms/files-device';
import {
  ClassField, closeForm, DueField, FieldError, FormButton, FormTop, LeaveGuard, MoreRow, NumberRow, OpensField, SelectField, Spot, ToggleRow, useDraft, useDraftPage,
  useSpots, WeekField, type FormProps,
} from '@/features/lms/form';
import { Preview } from '@/features/lms/preview';
import { useDelivery } from '@/features/lms/class-card';
import { useLms } from '@/features/lms/provider';
import { firstError, previewItem, publishedLines, wholeNumber } from '@/features/lms/teach';
import type { FileKind, Picked } from '@/features/lms/types';
import { CardList, DonePage, FixedTopPage, IconButton, LmsRow, MainButton, NotAvailable, PageTitle, Placeholder } from '@/features/lms/ui';
import { DEMO_MAX_BYTES, validateFiles } from '@/features/lms/validate';
import { sizeText } from '@/features/lms/view';
import { useStudyTheme } from '@/theme/provider';
import { fonts } from '@/theme/tokens';

const FILE_KINDS: FileKind[] = ['pdf', 'docx', 'pptx', 'jpg', 'png', 'zip', 'cpp'];

/** A new assignment or project (`type`), or a saved draft (`draft`). */
export default function LmsCreate() {
  const { type, draft: id } = useLocalSearchParams<{ type?: string; draft?: string }>(), { source } = useLms();
  const { result, now, reload } = useDraftPage();
  if (result.state === 'loading') return <Placeholder label="Opening the form" cards={[1, 1, 1]} />;
  if (result.state === 'failed' || !source) return <NotAvailable retry={reload} />;
  const kind = result.value.draft?.type ?? (type === 'project' || type === 'quiz' ? type : 'assignment');
  if (kind === 'quiz') return <Redirect href={`/lms/create-quiz${id ? `?draft=${encodeURIComponent(id)}` : ''}` as never} />;
  return <Form key={id ?? kind} {...result.value} type={kind} source={source} now={now} />;
}

function Form(props: FormProps) {
  const { courses, groups, now } = props, { zone } = useLms();
  const form = useDraft(props), { draft, change, errors, published } = form, delivery = useDelivery(draft.id), { scroller, mark, show } = useSpots();
  const [more, setMore] = useState(false), [preview, setPreview] = useState(false);
  const course = courses.find((c) => c.id === draft.courseId), at = Math.max(now, published?.at ?? 0);
  const guard = <LeaveGuard form={form} inner={preview ? () => setPreview(false) : null} />;

  if (preview) return <>{guard}<Preview item={previewItem(published?.draft ?? draft, at)} course={course} now={at} zone={zone} close onClose={() => setPreview(false)} /></>;
  if (published) {
    return <>{guard}<DonePage title="Published" lines={publishedLines(published.draft, course, published.at, zone)} note={delivery}
      button="Done" onPress={() => form.tap(() => router.dismissTo('/lms/teach' as never))} second={{ title: 'Preview as a student', onPress: () => form.tap(() => setPreview(true)) }} /></>;
  }
  function publish() {
    const first = firstError(form.check());
    if (!first) { void form.publish(); return; }
    if (first === 'opens' || first === 'marks' || first === 'fileTypes') setMore(true);
    show(first);
  }
  return <>
    {guard}
    <FixedTopPage at="form" close onBack={closeForm} scroller={scroller} top={<FormTop saving={form.saving} onPreview={() => setPreview(true)} />} footer={<View style={{ gap: 10 }}>
      {!!form.failed && <Notice error>{form.failed}</Notice>}
      <MainButton title="Publish" busy={form.busy} onPress={publish} />
    </View>}>
      <PageTitle title={`New ${draft.type}`} />
      <View style={{ gap: 18, marginTop: 18 }}>
        <Spot field="title" mark={mark}><Field label="Title" value={draft.title} onChangeText={(title) => change({ title })} error={errors.title} autoComplete="off" /></Spot>
        <Spot field="courseId" mark={mark}><ClassField draft={draft} change={change} error={errors.courseId} courses={courses} /></Spot>
        {draft.type === 'project' && <Spot field="group" mark={mark}><SelectField label="Group" value={draft.group} error={errors.group} onChange={(group) => change({ group })}
          options={[{ value: null, label: 'Everyone' }, ...(groups[draft.courseId] ?? []).map((g) => ({ value: g, label: g }))]} /></Spot>}
        <Spot field="note" mark={mark}><Field label="Instructions" value={draft.note} onChangeText={(note) => change({ note })} error={errors.note} multiline style={{ minHeight: 96, textAlignVertical: 'top' }} /></Spot>
        <Spot field="due" mark={mark}><DueField draft={draft} change={change} error={errors.due} now={now} zone={zone} /></Spot>
        <AttachField file={draft.attachment} onChange={(attachment) => change({ attachment })} />
        <MoreRow open={more} onPress={() => setMore(!more)} />
        {more && <Spot field="opens" mark={mark}><OpensField draft={draft} change={change} error={errors.opens} now={now} zone={zone} /></Spot>}
        {more && <WeekField draft={draft} change={change} course={course ?? courses[0]} />}
        {more && <Spot field="marks" mark={mark}><NumberRow label="Marks" value={draft.marks === null ? '' : String(draft.marks)} error={errors.marks} onChange={(text) => change({ marks: wholeNumber(text) })} /></Spot>}
        {more && <Spot field="fileTypes" mark={mark}><TypesField value={draft.fileTypes} error={errors.fileTypes} onChange={(fileTypes) => change({ fileTypes })} /></Spot>}
        {more && <View>
          <ToggleRow label="Accept late work" value={draft.allowLate} onChange={(allowLate) => change({ allowLate })} />
          <ToggleRow label="Notify students now" value={draft.notify} onChange={(notify) => change({ notify })} />
        </View>}
      </View>
    </FixedTopPage>
  </>;
}

function TypesField({ value, onChange, error }: { value: FileKind[]; onChange: (value: FileKind[]) => void; error?: string }) {
  const { colors } = useStudyTheme();
  return <View style={{ gap: 9 }}>
    <Txt variant="label">File types students can send</Txt>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{FILE_KINDS.map((kind) => {
      const on = value.includes(kind), name = kind.toUpperCase();
      return <Touch key={kind} label={name} selected={on} onPress={() => onChange(FILE_KINDS.filter((k) => (k === kind ? !on : value.includes(k))))}
        style={{ borderRadius: 22, paddingHorizontal: 14, alignItems: 'center', borderWidth: 1, borderColor: on ? colors.focus : colors.border, backgroundColor: on ? colors.mint : colors.surface }}>
        <Txt style={{ fontSize: 13.5, fontFamily: fonts.semibold }}>{name}</Txt>
      </Touch>;
    })}</View>
    <FieldError>{error}</FieldError>
  </View>;
}

/** One file or photo from the teacher. */
function AttachField({ file, onChange }: { file: Picked | null; onChange: (file: Picked | null) => void }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function pick(get: () => Promise<Picked[]>) {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const files = await get();
      if (!files.length) return;
      const problem = files.length > 1 ? 'You can attach one file.' : validateFiles(files, { fileTypes: [], maxBytes: DEMO_MAX_BYTES });
      if (problem) { setError(problem); return; }
      onChange(files[0]); setOpen(false);
    } catch (e) { setError(e instanceof Error ? e.message : 'The file could not be added. Try again.'); } finally { setBusy(false); }
  }
  const photo = (camera: boolean) => pick(async () => (await pickPhotos(camera, 1)).map(({ uri, size, ext }) => ({ uri, size, name: `Photo.${ext}` })));
  return <View style={{ gap: 10 }}>
    {file ? <CardList><LmsRow icon="file" title={file.name} detail={sizeText(file.size)} label={`${file.name}, ${sizeText(file.size)}.`}
      trailing={<IconButton icon="close" label={`Remove ${file.name}`} onPress={() => { setError(''); onChange(null); }} />} /></CardList>
      : !open ? <FormButton dashed title="Attach a file" onPress={() => setOpen(true)} />
        : <>
          <FormButton title="Choose a file" disabled={busy} onPress={() => void pick(() => pickFiles(FILE_KINDS))} />
          <FormButton title="Take a photo" disabled={busy} onPress={() => void photo(true)} />
          <FormButton title="Choose a photo" disabled={busy} onPress={() => void photo(false)} />
        </>}
    <FieldError>{error}</FieldError>
  </View>;
}
