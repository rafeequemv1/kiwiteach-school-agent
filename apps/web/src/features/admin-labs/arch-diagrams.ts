import type { FlowEdge, FlowNode } from './flow-diagram';

/** The App architecture page's diagrams: KiwiTeach on Cloudflare, by hand. */

export const PLATFORM: { nodes: FlowNode[]; edges: FlowEdge[] } = {
  nodes: [
    { id: 'browser', label: 'arch.n.browser', col: 0, row: 1 },
    { id: 'worker', label: 'arch.n.worker', col: 1, row: 1, kind: 'worker' },
    { id: 'd1', label: 'arch.n.d1', col: 2, row: 0, kind: 'store' },
    { id: 'r2', label: 'arch.n.r2', col: 2, row: 1, kind: 'store' },
    { id: 'do', label: 'arch.n.do', col: 2, row: 2, kind: 'worker' },
    { id: 'ai', label: 'arch.n.ai', col: 3, row: 0, kind: 'ai' },
    { id: 'email', label: 'arch.n.email', col: 3, row: 1, kind: 'worker' },
    { id: 'limits', label: 'arch.n.limits', col: 3, row: 2, kind: 'worker' },
  ],
  edges: [
    ['browser', 'worker', 'arch.e.bindings'],
    ['worker', 'd1'],
    ['worker', 'r2'],
    ['worker', 'do'],
    ['worker', 'ai'],
    ['worker', 'email'],
    ['worker', 'limits'],
    ['do', 'd1', 'arch.e.grades'],
  ],
};

export const AI_FLOW: { nodes: FlowNode[]; edges: FlowEdge[] } = {
  nodes: [
    { id: 'teacher', label: 'arch.n.teacher', col: 0, row: 1 },
    { id: 'web', label: 'arch.n.web', col: 1, row: 1 },
    { id: 'api', label: 'arch.n.api', col: 2, row: 1, kind: 'worker' },
    { id: 'budget', label: 'arch.n.budget', col: 3, row: 0, kind: 'store' },
    { id: 'model', label: 'arch.n.model', col: 3, row: 1, kind: 'ai' },
    { id: 'tools', label: 'arch.n.tools', col: 3, row: 2, kind: 'worker' },
    { id: 'usage', label: 'arch.n.usage', col: 4, row: 0, kind: 'store' },
    { id: 'data', label: 'arch.n.data', col: 4, row: 2, kind: 'store' },
  ],
  edges: [
    ['teacher', 'web'],
    ['api', 'web', 'arch.e.stream'],
    ['api', 'budget', 'arch.e.reserve'],
    ['api', 'model', 'arch.e.turns'],
    ['model', 'tools', 'arch.e.calls'],
    ['tools', 'data', 'arch.e.guarded'],
    ['budget', 'usage', 'arch.e.settle'],
  ],
};

const chain = (row: number, ids: [string, FlowNode['label']][], kind?: FlowNode['kind']) => ({
  nodes: ids.map(([id, label], col): FlowNode => ({ id, label, col, row, ...(kind && { kind }) })),
  edges: ids.slice(1).map(([id], i): FlowEdge => [ids[i]?.[0] ?? '', id]),
});

const teacher = chain(0, [
  ['t1', 'arch.j.signin'],
  ['t2', 'arch.j.school'],
  ['t3', 'arch.j.build'],
  ['t4', 'arch.j.print'],
  ['t5', 'arch.j.scan'],
  ['t6', 'arch.j.results'],
]);
const student = chain(
  1,
  [
    ['s1', 'arch.j.sSignin'],
    ['s2', 'arch.j.join'],
    ['s3', 'arch.j.exam'],
    ['s4', 'arch.j.report'],
  ],
  'store',
);
const operator = chain(
  2,
  [
    ['o1', 'arch.j.admin'],
    ['o2', 'arch.j.review'],
    ['o3', 'arch.j.content'],
    ['o4', 'arch.j.ai'],
    ['o5', 'arch.j.data'],
  ],
  'worker',
);

export const JOURNEYS: { nodes: FlowNode[]; edges: FlowEdge[] } = {
  nodes: [...teacher.nodes, ...student.nodes, ...operator.nodes],
  edges: [...teacher.edges, ...student.edges, ...operator.edges],
};
