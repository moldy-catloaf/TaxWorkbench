# Plan-06: 사용자 확장성 (Extensibility)

> Tax Workbench Implementation Plan v4.3 - 신규 섹션
> 전체 인덱스: [Plan.md](Plan.md)
> 관련: [Plan-04-Frontend-UX.md](Plan-04-Frontend-UX.md) (UI 설계), [Plan-03-Backend.md](Plan-03-Backend.md) (API)

## 핵심 문제

**"사용자가 뭘 확장해서 할 수 있는 게 아예 없다."**

현재 구현은 읽기 + 기본 인라인 편집만 되고, 구글 시트/엑셀처럼 사용자가 직접 데이터를 관리하고 확장하는 기능이 전무하다:
- 콤보박스(담당자, 세목 등) 옵션을 사용자가 관리할 수 없음 (하드코딩)
- 행 추가/삭제가 자유롭지 않음
- 열 표시/숨김, 너비 조절이 불가
- 우클릭 메뉴 없음
- 필터/정렬 설정을 저장할 수 없음

## 구글 시트 vs 현재 구현 갭 분석

| 기능 | 구글 시트 | 현재 구현 | 갭 | 우선순위 |
|------|----------|----------|-----|---------|
| 행 추가 | 테이블 끝에서 바로 입력 | 다이얼로그만 (Ctrl+N) | **테이블 끝 빈 행 or 즉시 추가** | P0 |
| 행 삭제 | 우클릭 -> 삭제 | 미구현 | **컨텍스트 메뉴 + 확인 다이얼로그** | P0 |
| 담당자 콤보박스 | 자유 입력 + 기존 값 자동완성 | 하드코딩 4명 (user-store.ts) | **API 기반 목록 + 자유 입력** | P0 |
| 태그 관리 | 자유 입력 | 인라인 편집 미완성 | **Multi-select 칩 + 자유 입력** | P0 |
| 우클릭 메뉴 | 행 복사/삭제/삽입 | 미구현 | **ContextMenu 컴포넌트** | P0 |
| 열 표시/숨기기 | 열 메뉴 | 미구현 | **헤더 우클릭 or 설정 패널** | P1 |
| 열 너비 조절 | 드래그 | 고정 size | **TanStack columnResizeMode** | P1 |
| 메모 편집 | 셀에서 직접 | 서랍에서만 | **Popover 텍스트영역** | P1 |
| CSV Export | 필터 반영 다운로드 | Ctrl+Shift+E 미완성 | **실제 동작하는 Export** | P1 |
| Ctrl+Z/Y | 실행 취소 | 미구현 | **Undo/Redo 스택** | P1 |
| 필터 저장 | "뷰" 저장 | quickFilter만 | **저장된 뷰 (localStorage)** | P2 |
| 정렬 다중 열 | 여러 열 동시 | 단일 열만 | **multi-sort** | P2 |
| 충돌 해결 UI | - | 미구현 | **409 Conflict -> 3-way merge** | P2 |

---

## P0 - 필수 구현 (사용자가 "관리"를 느끼려면)

### P0-1. 행 추가: 빠른 생성

**현재**: Ctrl+N -> 다이얼로그 -> 모든 필드 채우기 -> 생성 (느림)

**목표**: 구글 시트처럼 테이블에서 즉시 행 추가

**구현 방안 A - 테이블 끝 "+" 행:**
```
| ... | 마지막 데이터 행 | ... |
+-----+------------------+-----+
| [+] | 클릭하여 새 업무 추가...  |   <- 항상 테이블 끝에 고정
+-----+------------------+-----+
```
- 클릭 시 빈 행이 추가되고 첫 번째 편집 가능 셀에 포커스
- 업체명(필수) 입력 시 API `POST /api/work-items` 호출
- 나머지 필드는 기본값 (상태=TODO, 우선순위=NORMAL)
- ESC로 빈 행 제거

**구현 방안 B - Ctrl+N 간소화:**
- 기존 다이얼로그 유지하되, 필수 필드만 표시 (업체명 + 세목)
- 나머지는 테이블에서 인라인 편집

**선택: A + B 병행** - 빠른 추가와 상세 추가 모두 지원

**수정 파일:**
- `WorkbenchTable.tsx`: 테이블 끝에 빈 행 렌더링
- `useInlineEdit.ts`: 신규 행 편집 모드 처리
- `work-item-index.ts`: optimistic create + API 연동

### P0-2. 행 삭제

**현재**: 미구현

**목표**: 선택 -> Delete 또는 우클릭 -> 삭제

```
선택된 행(들) -> Delete 키 또는 컨텍스트 메뉴 "삭제"
  -> 확인 다이얼로그: "선택된 3건을 삭제하시겠습니까?"
  -> [삭제] 클릭 -> API DELETE /api/work-items/{id}
  -> Optimistic: 즉시 인메모리에서 제거
  -> 실패 시 롤백 + toast.error
```

**수정 파일:**
- `useKeyboardNav.ts`: Delete 키 핸들링 (편집 모드가 아닐 때만)
- `WorkbenchTable.tsx`: 삭제 확인 다이얼로그
- `work-item-index.ts`: `deleteItem()` 액션 추가
- `api-client.ts`: DELETE 엔드포인트 호출

### P0-3. 담당자 Combobox: 하드코딩 -> 동적

**현재**: `user-store.ts`에 4명 하드코딩

**목표**: API에서 담당자 목록 조회 + 자유 입력 자동완성

```typescript
// 현재 (하드코딩)
const SEED_USERS: User[] = [
  { id: 1, name: 'kimtax', role: '대표세무사' },
  // ...
]

// 개선 (API 기반)
// 1. GET /api/users -> 서버에서 사용자 목록 조회
// 2. 인메모리 캐시 (Zustand)
// 3. Combobox에서 자동완성 + 자유 입력
```

**Combobox UX:**
```
[담당자 셀 클릭 or Enter]
  -> Combobox 열림
  -> 기존 담당자 목록 표시 (API에서 가져온 목록)
  -> 타이핑 시 필터링 (자동완성)
  -> 목록에 없는 값도 Enter로 확정 가능 (자유 입력)
  -> blur 또는 Enter -> 선택 확정 -> PATCH API 호출
```

**수정 파일:**
- `InlineEditCell.tsx`: SelectEditor를 Combobox로 교체 (담당자 셀)
- `user-store.ts`: API fetch 추가, 하드코딩 제거
- 백엔드: `GET /api/users` 엔드포인트 (이미 시드 데이터 존재)

### P0-4. 태그 인라인 편집

**현재**: 태그 표시만 됨, 편집 불가

**목표**: 셀에서 직접 태그 추가/제거

```
[태그 셀 클릭]
  -> 현재 태그: [VIP] [3월마감] [x]  <- 각 태그에 x 버튼
  -> [+ 추가] 버튼 or 타이핑 시작
  -> 기존 태그 자동완성 (인메모리에서 모든 WorkItem의 tags 수집)
  -> Enter로 새 태그 추가
  -> PATCH API 호출 (tags 필드 업데이트)
```

**수정 파일:**
- `InlineEditCell.tsx`: TagEditor 서브 컴포넌트 추가
- Multi-select 칩 UI (shadcn/ui Badge + Popover)

### P0-5. 우클릭 컨텍스트 메뉴

**현재**: 미구현

**목표**: 행 우클릭 시 메뉴 표시

```
[행 우클릭]
+--------------------+
| 서랍 열기     Space |
| -----              |
| 행 복사       Ctrl+C|
| 행 삭제       Delete|
| 행 위에 추가        |
| -----              |
| 상태 변경 ->        |
|   할일              |
|   진행중            |
|   완료              |
|   보류              |
+--------------------+
```

**구현:**
- Radix ContextMenu 사용 (shadcn/ui)
- 행 `onContextMenu` 이벤트 핸들링
- 각 메뉴 항목에 해당 액션 연결

**수정 파일:**
- `WorkbenchTable.tsx`: 행에 onContextMenu 바인딩
- `ContextMenu.tsx`: 신규 컴포넌트
- `useContextMenu.ts`: 신규 훅 (메뉴 상태 + 액션 핸들러)

---

## P1 - 확장성

### P1-1. 열 표시/숨기기

**구현:**
- 헤더 우클릭 -> "이 열 숨기기" 또는 설정 패널에서 토글
- TanStack Table의 `columnVisibility` 상태 활용
- localStorage에 저장 (`tw-column-visibility`)
- 설정 패널: 드래그앤드롭으로 열 순서 변경도 가능

**수정 파일:**
- `WorkbenchTable.tsx`: columnVisibility 상태 + 헤더 우클릭 메뉴
- `ColumnSettingsPanel.tsx`: 신규 컴포넌트 (열 표시/숨김/순서 관리)
- `column-settings-store.ts`: 신규 Zustand 스토어 (localStorage 연동)

### P1-2. 열 너비 드래그 조절

**구현:**
- TanStack Table 내장: `columnResizeMode: "onEnd"` + `enableColumnResizing: true`
- 헤더 우측 드래그 핸들
- 사용자 설정 localStorage 저장

**수정 파일:**
- `WorkbenchTable.tsx`: useReactTable 옵션에 리사이즈 설정 추가
- 헤더 렌더링에 드래그 핸들 추가

### P1-3. 메모 Popover 편집

**현재**: 서랍에서만 편집 가능

**목표**: 메모 셀 더블클릭 -> Popover 텍스트영역

```
[메모 셀 더블클릭]
  -> Popover 열림 (300px x 200px 텍스트영역)
  -> 자유 입력
  -> 외부 클릭 or Ctrl+Enter -> 저장
  -> ESC -> 취소
```

**수정 파일:**
- `InlineEditCell.tsx`: MemoEditor 서브 컴포넌트 (Popover + Textarea)

### P1-4. CSV Export 실제 동작

**현재**: `useGlobalKeyboard.ts`에서 `window.location.href` 설정만 있음

**목표**: 현재 필터 상태를 쿼리 파라미터로 전달하여 실제 다운로드

**수정 파일:**
- `useGlobalKeyboard.ts`: 필터 -> 쿼리 파라미터 변환 완성
- 백엔드: `GET /api/work-items/export` StreamingResponseBody 구현

### P1-5. Ctrl+Z/Y 실행 취소

**구현:**
- Undo/Redo 스택 (최근 50개 변경)
- 각 변경 시 `{ field, oldValue, newValue, workItemId }` 기록
- Ctrl+Z: 스택에서 pop -> 이전 값으로 PATCH
- Ctrl+Y: redo 스택에서 pop -> 다시 적용

**수정 파일:**
- `useUndoRedo.ts`: 신규 훅
- `useInlineEdit.ts`: 편집 완료 시 undo 스택에 push
- `useKeyboardNav.ts`: Ctrl+Z/Y 핸들링

---

## P2 - 고급

### P2-1. 저장된 뷰 (Saved Views)

```
[현재 필터/정렬/열 설정] -> [뷰 저장] 버튼 -> 이름 입력 -> localStorage에 저장
[뷰 목록 드롭다운] -> 저장된 뷰 선택 -> 필터/정렬/열 설정 일괄 적용
```

- 뷰 = `{ name, filters, sort, columnVisibility, columnOrder, columnSizes }`
- localStorage: `tw-saved-views` 키에 JSON 배열
- 기본 뷰: "전체", "내 업무", "이번주 마감", "VIP"

### P2-2. 다중 열 정렬

- TanStack Table의 `enableMultiSort: true`
- Shift+클릭으로 2차 정렬 추가
- 헤더에 정렬 순서 번호 표시 (1, 2, 3...)

### P2-3. 충돌 해결 UI

- 409 Conflict 응답 시 ConflictDialog 표시
- 3-way merge: 원본 값, 내 변경, 서버 현재 값 비교
- [내 변경 적용] [서버 값 유지] [직접 선택] 3가지 옵션

---

## 구현 순서 (Phase 매핑)

| Phase | 항목 | 예상 작업량 |
|-------|------|-----------|
| **Phase 2** (Day 3-4) | P0-1 행 추가, P0-2 행 삭제, P0-3 담당자 Combobox | 각 2~4시간 |
| **Phase 2** | P0-5 컨텍스트 메뉴 | 2시간 |
| **Phase 3** (Day 5-6) | P0-4 태그 편집, P1-1 열 토글, P1-2 열 리사이즈 | 각 1~3시간 |
| **Phase 3** | P1-3 메모 Popover, P1-4 Export 동작 | 각 1~2시간 |
| **Phase 4** (Day 7) | P1-5 Undo/Redo | 3시간 |
| **Phase 5** | P2-1 저장된 뷰, P2-2 다중 정렬, P2-3 충돌 UI | 시간 여유 시 |
| **Phase 2** | P0-6 Bulk 상태 변경, P0-7 Bulk 담당자 변경 | 각 2시간 |
| **Phase 2** | P0-8 친절한 에러 메시지, P0-9 한국어 enum 매핑 | 각 1~2시간 |
| **Phase 3** | P1-6 알림 센터, P1-7 누적 메모 | 각 3~4시간 |
| **Phase 3** | P1-8 DONE 되돌리기, P1-9 bizNo 검색 | 각 1시간 |
| **Phase 5** | P2-4 엑셀 업로드, P2-5 업무 템플릿, P2-6 커스텀 조건부 서식 | 시간 여유 시 |

---

## 3-Agent 시뮬레이션 피드백 종합

> v4.3 신규 — 세무사 3명(kimtax, parkacct, choirookie) 에이전트가 실제 API를 호출하며 시스템을 테스트한 결과

### kimtax (대표세무사) — 종합 72/100점

| 항목 | 피드백 | 반영 |
|------|--------|------|
| 마감 알림 | "마감 다가오는 건 알림이 없으면 관리가 안 된다" | §4.15 L3 알림 센터 |
| 변경 추적 | "누가 뭘 바꿨는지 한눈에 봐야 한다" | L3 알림 센터 + AuditDrawer |
| 일괄 변경 | "담당자 일괄 변경이 안 되면 시즌에 죽는다" | P0-6, P0-7 Bulk 조작 |
| DONE 되돌리기 | "DONE 상태를 되돌릴 수 없으면 실무에서 문제" | P1-8 DONE 롤백 (admin) |

### parkacct (담당세무사)

| 항목 | 피드백 | 반영 |
|------|--------|------|
| 에러 메시지 | "500 에러가 뜨면 뭐가 잘못된 건지 모른다" | P0-8 RFC 7807 한국어 |
| 사업자번호 검색 | "사업자번호로 고객 검색이 안 된다" | P1-9 bizNo 검색 |
| 누적 메모 | "메모는 덮어쓰기가 아니라 누적형이어야" | P1-7 채팅형 메모 |
| 엑셀 업로드 | "엑셀 직접 업로드 (.xlsx) 지원해야" | P2-4 SheetJS |

### choirookie (수습세무사)

| 항목 | 피드백 | 반영 |
|------|--------|------|
| 한국어 입력 | "할일/진행/완료 입력하면 매핑이 안 된다" | P0-9 한국어 enum |
| 유효성 피드백 | "셀 편집 시 유효성 검증 피드백이 없다" | P0-8 인라인 피드백 |
| 업무 템플릿 | "3월 시즌용 일괄 생성이 필요" | P2-5 템플릿 |
| 실행 취소 | "Ctrl+Z가 안 되니 실수가 무섭다" | P1-5 Undo/Redo |

---

## P0 추가 (v4.3) — 입력 자유도 강화

### P0-6. Bulk 상태 변경

**현재**: 상태 변경은 개별 셀 편집만 가능
**목표**: 체크박스로 여러 행 선택 → 상태 일괄 변경

```
[✓] 행 1  (주)한빛  법인세  할일
[✓] 행 3  이영수    소득세  진행중
[✓] 행 7  삼성전자  부가세  할일

→ 상단 Bulk 액션 바 표시:
+--------------------------------------------------+
| 3건 선택됨  [상태 변경 v] [담당자 변경 v] [삭제]  |
+--------------------------------------------------+

→ [상태 변경] 클릭 → 드롭다운: 할일 / 진행중 / 완료 / 보류
→ 선택 시 3건 모두 PATCH API 호출 (Promise.allSettled)
→ 성공: toast.success("3건 상태 변경 완료")
→ 부분 실패: toast.warning("2건 성공, 1건 실패: {이유}")
```

**수정 파일:**
- `WorkbenchTable.tsx`: 체크박스 다중 선택 + Bulk 액션 바
- `work-item-index.ts`: `bulkUpdateStatus()` 액션
- `BulkActionBar.tsx`: 신규 컴포넌트

### P0-7. Bulk 담당자 변경

P0-6과 동일 패턴. [담당자 변경] 클릭 → Combobox → 선택 시 일괄 PATCH.

### P0-8. 친절한 에러 메시지 + 인라인 유효성 피드백

**현재**: 500 에러 → 사용자에게 의미 없는 메시지
**목표**: RFC 7807 응답 → 한국어 친절 메시지 + 셀 편집 시 즉시 유효성 피드백

```typescript
// API 에러 매핑 (api-client.ts)
const ERROR_MESSAGES: Record<string, string> = {
  '/errors/inactive-client': 'INACTIVE 고객에는 업무를 생성할 수 없습니다.',
  '/errors/vip-assignee-required': 'VIP 고객은 담당자 지정이 필수입니다.',
  '/errors/invalid-bizno': '사업자번호 형식이 올바르지 않습니다. (예: 123-45-67890)',
  '/errors/optimistic-lock': '다른 사용자가 이미 수정했습니다. 새로고침 후 다시 시도하세요.',
};
```

셀 편집 인라인 유효성:
```
[사업자번호 셀 편집 중]
  "12345678" 입력 → 빨간 테두리 + 아래 "형식: 123-45-67890" 안내
  "123-45-67890" 입력 → 초록 테두리 + ✓ 표시
```

### P0-9. 한국어 enum 매핑 + 자동완성

**현재**: "할일" 입력 시 매핑 안 됨
**목표**: 한국어 입력 → 자동 enum 매핑

```typescript
const KOREAN_ENUM_MAP: Record<string, Record<string, string>> = {
  status: {
    '할일': 'TODO', '할 일': 'TODO', 'todo': 'TODO',
    '진행': 'IN_PROGRESS', '진행중': 'IN_PROGRESS', '진행 중': 'IN_PROGRESS',
    '완료': 'DONE', 'done': 'DONE',
    '보류': 'HOLD', 'hold': 'HOLD',
  },
  taxType: {
    '법인세': 'CORPORATE', '소득세': 'INCOME', '부가세': 'VAT',
    '종합소득세': 'GENERAL_INCOME', '양도세': 'TRANSFER',
  },
};
```

Combobox에서 한국어 타이핑 시 자동완성 목록에 매칭 항목 표시.

---

## P1 추가 (v4.3)

### P1-6. 알림 센터

§4.15 L3 참조. 헤더 벨 아이콘 + 드롭다운 알림 목록.

**알림 종류:**
- 마감 D-3: "법인세 마감 3일 전 (5건)"
- 마감 D-day: "오늘 마감 업무 3건"
- 마감 초과: "마감 초과 12건"
- VIP 미배정: "VIP 고객 담당자 미배정 2건"
- 타 사용자 변경: "parkacct님이 3건 수정"

### P1-7. 누적 메모 (채팅형)

**현재**: 메모 필드 = 단일 텍스트, 덮어쓰기
**목표**: 채팅처럼 타임스탬프 + 작성자 + 내용 누적

```
메모 서랍 (또는 Popover):
+--------------------------------------------+
| 메모                                        |
|                                            |
| kimtax  2024-03-05 14:30                   |
| "세금계산서 발급 확인 필요"                    |
|                                            |
| parkacct  2024-03-06 09:15                 |
| "발급 완료, 3/10까지 신고 예정"               |
|                                            |
| [메모 입력...]                    [전송]    |
+--------------------------------------------+
```

**데이터 모델**: `notes: Array<{ author, content, createdAt }>`
- 기존 단일 `memo` 필드 → `notes` 배열로 마이그레이션
- PATCH API: 기존 배열에 append (덮어쓰기 아님)

### P1-8. ~~DONE 상태 되돌리기 (Admin Only)~~ — 제거됨

> 전이 규칙이 전면 제거되어 모든 상태 간 자유 전환 가능. 별도 admin 체크 불필요.

### P1-9. 사업자번호(bizNo) 검색

Ctrl+F 검색 시 bizNo 패턴도 매칭:
- "123-45" 입력 → bizNo가 "123-45-xxxxx"인 항목 매칭
- 하이픈 없이 "12345" 입력해도 매칭 (정규화 비교)

---

## 현재 코드에서 수정이 필요한 파일 요약

| 파일 | 변경 사항 |
|------|---------|
| `WorkbenchTable.tsx` | 컨텍스트 메뉴, 빈 행 추가, 열 리사이즈, 삭제 확인 |
| `InlineEditCell.tsx` | Combobox 에디터, TagEditor, MemoEditor 추가 |
| `useKeyboardNav.ts` | Delete 삭제, Ctrl+Z/Y 핸들링 |
| `useInlineEdit.ts` | 신규 행 편집 모드, undo 스택 연동 |
| `useGlobalKeyboard.ts` | Export 쿼리 파라미터 완성 |
| `user-store.ts` | API 기반 사용자 목록으로 전환 |
| `work-item-index.ts` | `deleteItem()`, `createItem()` 액션 추가 |
| `ui-store.ts` | 컨텍스트 메뉴 상태 추가 |
| **신규** `ContextMenu.tsx` | 우클릭 메뉴 컴포넌트 |
| **신규** `ColumnSettingsPanel.tsx` | 열 설정 패널 |
| **신규** `useContextMenu.ts` | 컨텍스트 메뉴 훅 |
| **신규** `useColumnSettings.ts` | 열 설정 훅 |
| **신규** `useUndoRedo.ts` | Undo/Redo 훅 |
| **신규** `column-settings-store.ts` | 열 설정 Zustand 스토어 |
| **신규** `BulkActionBar.tsx` | Bulk 상태/담당자 변경 액션 바 |
| **신규** `NotificationCenter.tsx` | 알림 센터 벨 아이콘 + 드롭다운 |
| **신규** `notification-store.ts` | 알림 Zustand 스토어 |
| **신규** `useNotifications.ts` | 알림 계산 훅 |
| `api-client.ts` | RFC 7807 에러 매핑 + 한국어 메시지 |
| `InlineEditCell.tsx` | 인라인 유효성 피드백 + 한국어 enum 매핑 |
