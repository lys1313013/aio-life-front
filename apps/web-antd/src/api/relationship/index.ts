import type {
  ApiRequests,
  PersonCompanyVO,
  PersonVO,
  UniversityDetailVO,
  UniversityOptionVO,
} from '#/api/payload';

import { pickPayload, pickQuery } from '#/api/payload';
import { requestClient } from '#/api/request';

/**
 * 图谱节点
 */
export interface GraphNode {
  id: string;
  name: string;
  avatar?: string;
  category?: string;
}

/**
 * 图谱边
 */
export interface GraphEdge {
  source: string;
  target: string;
  relationType: string;
  direction?: string;
  description?: string;
}

/**
 * 图谱数据
 */
export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

type PersonSchoolFields = Pick<
  ApiRequests['PersonReq'],
  | 'doctoralSchool'
  | 'doctoralSchoolId'
  | 'highSchool'
  | 'juniorHighSchool'
  | 'mastersSchool'
  | 'mastersSchoolId'
  | 'primarySchool'
  | 'undergraduateSchool'
  | 'undergraduateSchoolId'
>;

/**
 * 人物请求 DTO
 */
export interface PersonReq extends PersonSchoolFields {
  name: string;
  avatar?: string;
  category?: string;
  description?: string;
  tags?: string;
  birthday?: string;
  phone?: string;
  email?: string;
  socialLinks?: string;
  notes?: string;
}

/**
 * 人物基础信息
 */
export interface PersonBasicVO {
  id: string;
  name: string;
  avatar?: string;
  category?: string;
}

/**
 * 关系详情
 */
export interface RelationshipDetailVO {
  id: string;
  relationType: string;
  direction?: string;
  description?: string;
  tags?: string;
  target: PersonBasicVO;
}

/**
 * 人物详情 VO（包含关系）
 */
export interface PersonDetailVO extends PersonSchoolFields {
  id: string;
  name: string;
  avatar?: string;
  category?: string;
  description?: string;
  tags?: string;
  birthday?: string;
  phone?: string;
  email?: string;
  socialLinks?: string;
  notes?: string;
  companies: null | PersonCompanyVO[];
  relationships: RelationshipDetailVO[];
}

/**
 * 关系请求 DTO
 */
export interface RelationshipReq {
  id?: string;
  sourcePersonId: string;
  targetPersonId: string;
  relationType: string;
  direction?: string;
  description?: string;
  tags?: string;
}

// ==================== 接口 ====================

/**
 * 获取图谱数据
 */
export async function getGraphData() {
  return requestClient.get<GraphData>('/relationships/graph');
}

/**
 * 获取人物列表（图谱格式）
 */
export async function getPersons() {
  return requestClient.get<GraphData>('/relationships/persons');
}

/**
 * 获取人物详情
 */
export async function getPerson(id: string) {
  return requestClient.get<PersonDetailVO>(`/relationships/persons/${id}`);
}

/** 搜索公共高校目录。 */
export async function searchUniversities(keyword: string) {
  return requestClient.get<UniversityOptionVO[]>(
    '/relationships/universities/search',
    {
      params: pickQuery('/relationships/universities/search', { keyword }),
    },
  );
}

export async function getUniversity(id: string) {
  return requestClient.get<UniversityDetailVO>(
    `/relationships/universities/${encodeURIComponent(id)}`,
  );
}

/** 搜索人物。 */
export async function searchPersons(keyword: string) {
  return requestClient.get<PersonVO[]>('/relationships/persons/search', {
    params: { keyword },
  });
}

/**
 * 创建人物
 */
export async function createPerson(data: ApiRequests['PersonReq']) {
  return requestClient.post(
    '/relationships/persons',
    pickPayload('PersonReq', data),
  );
}

/**
 * 更新人物
 */
export async function updatePerson(id: string, data: ApiRequests['PersonReq']) {
  return requestClient.put(
    `/relationships/persons/${id}`,
    pickPayload('PersonReq', data),
  );
}

/**
 * 删除人物
 */
export async function deletePerson(id: string) {
  return requestClient.delete(`/relationships/persons/${id}`);
}

/**
 * 创建关系
 */
export async function createRelationship(data: ApiRequests['RelationshipReq']) {
  return requestClient.post(
    '/relationships',
    pickPayload('RelationshipReq', data),
  );
}

/**
 * 更新关系
 */
export async function updateRelationship(
  id: string,
  data: ApiRequests['RelationshipUpdateReq'],
) {
  return requestClient.put(
    `/relationships/${id}`,
    pickPayload('RelationshipUpdateReq', data),
  );
}

/**
 * 删除关系
 */
export async function deleteRelationship(id: string) {
  return requestClient.delete(`/relationships/${encodeURIComponent(id)}`);
}
