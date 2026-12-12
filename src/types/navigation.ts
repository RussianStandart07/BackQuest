export type RootStackParamList = {
  Tabs: undefined;
  GearForm: { mode: 'create' } | { mode: 'edit'; gearId: number };
  PackForm: { mode: 'create' } | { mode: 'edit'; packId: number };
  PackDetail: { packId: number };
  SelectGear: { packId: number };
  CompleteQuest: { sidequestId: string };
  JournalDetail: { entryId: number };
  JournalForm: { mode: 'create' } | { mode: 'edit'; entryId: number };
};
export type TabParamList = {
  MyPacks: undefined; GearLocker: undefined; Sidequests: undefined; Journal: undefined;
};
