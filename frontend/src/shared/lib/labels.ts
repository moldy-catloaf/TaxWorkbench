// 모든 enum 한국어 레이블과 옵션을 한 곳에서 관리
export const STATUS_LABELS: Record<string, string> = {
  TODO: '할일', IN_PROGRESS: '진행', DONE: '완료', HOLD: '보류'
}
export const STATUS_OPTIONS = [
  { value: 'TODO', label: '할일' }, { value: 'IN_PROGRESS', label: '진행' },
  { value: 'DONE', label: '완료' }, { value: 'HOLD', label: '보류' },
]
export const WORK_TYPE_LABELS: Record<string, string> = {
  FILING: '신고', BOOKKEEPING: '기장', CONSULTING: '상담', OTHER: '기타'
}
export const TAX_TYPE_LABELS: Record<string, string> = {
  CORPORATE_TAX: '법인세', INCOME_TAX: '소득세', VAT: '부가세', WITHHOLDING_TAX: '원천세'
}
export const PRIORITY_LABELS: Record<string, string> = {
  URGENT: '긴급', HIGH: '높음', NORMAL: '보통', LOW: '낮음'
}
export const FIELD_LABELS: Record<string, string> = {
  status: '상태', assignee: '담당자', dueDate: '마감일', priority: '우선순위',
  memo: '메모', type: '업무유형', taxType: '세목', tags: '태그', taxYear: '귀속연도',
  clientName: '업체명', businessNo: '사업자번호',
}
// filter option arrays with "전체" prefix
export const STATUS_FILTER_OPTIONS = [{ value: '', label: '전체' }, ...STATUS_OPTIONS]
export const TYPE_FILTER_OPTIONS = [
  { value: '', label: '전체' },
  { value: 'FILING', label: '신고' }, { value: 'BOOKKEEPING', label: '기장' },
  { value: 'CONSULTING', label: '상담' }, { value: 'OTHER', label: '기타' },
]
export const TAX_TYPE_FILTER_OPTIONS = [
  { value: '', label: '전체' },
  { value: 'CORPORATE_TAX', label: '법인세' }, { value: 'INCOME_TAX', label: '소득세' },
  { value: 'VAT', label: '부가세' }, { value: 'WITHHOLDING_TAX', label: '원천세' },
]
export const PRIORITY_FILTER_OPTIONS = [
  { value: '', label: '전체' },
  { value: 'URGENT', label: '긴급' }, { value: 'HIGH', label: '높음' }, { value: 'NORMAL', label: '보통' }, { value: 'LOW', label: '낮음' },
]
