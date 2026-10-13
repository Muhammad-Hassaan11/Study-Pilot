export type LegacyDeviceSnapshot = {
  owner: string; profileJson: string; academicsJson: string; plannerJson: string;
  gradingJson: string; studyJson: string | null;
};
export async function snapshotLegacyDevice(_value: LegacyDeviceSnapshot): Promise<void> {}
