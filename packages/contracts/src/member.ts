import type { GuildView } from './guild.js';
import type { CandidateView, RecruitmentAttribute, RecruitmentView } from './recruitment.js';

export type LabeledAttribute = RecruitmentAttribute & { label: string };
export type MemberView = {
  id: string; name: string; class_id: string; class_version: number; class_label: string;
  level: string; xp: string; attributes: LabeledAttribute[];
};
export type RosterView = { guild: GuildView; members: MemberView[] };
export type LabeledCandidate = Omit<CandidateView, 'attributes'> & {
  class_label: string; attributes: LabeledAttribute[];
};
export type RecruitView = Omit<RecruitmentView, 'candidates'> & { candidates: LabeledCandidate[] };
