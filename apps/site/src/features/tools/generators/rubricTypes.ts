/** A criterion with descriptors from strongest to weakest (4 quality tiers). */
export type RubricCriterion = {
  name: string;
  tiers: [string, string, string, string];
  weight: number;
};

export type RubricPresetId =
  | 'essay'
  | 'presentation'
  | 'project'
  | 'lab_report'
  | 'group_work'
  | 'poster'
  | 'problem_solving'
  | 'reading_response';
