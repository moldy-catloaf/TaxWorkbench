# Plan-04: 디자이너 UX/UI 설계 + 프론트엔드 디렉토리 구조

> Tax Workbench Implementation Plan v4.3 - Sections 4, 5
> 전체 인덱스: [Plan.md](Plan.md)
> 사용자 확장성 관련: [Plan-06-Extensibility.md](Plan-06-Extensibility.md)

## 4.1 디자인 철학

**"엑셀의 효율성 + 모던 웹의 우아함"**

세무사는 엑셀에 익숙하다. 따라서:
- 테이블 중심 레이아웃 (스프레드시트 감성)
- 키보드 중심 인터랙션 (마우스 최소화)
- 정보 밀도 높은 UI (한 화면에 최대한 많은 데이터)
- 그러면서도 시각적 위계와 색상으로 상태를 직관적으로 전달

**벤치마킹 결과:**
- WEHAGO T: "고객사 x 세목" 매트릭스 테이블, 색상으로 진행 상태 표시
- TaxDome: 각 업무에 "현재 단계 체류 시간" 카운터 표시 -> 병목 즉시 감지
- Airtable: 전체 레코드 클라이언트 로드 + 가상 스크롤, Spacebar로 서랍
- Linear: 원형 아이콘 진행 상태, 커맨드 팔레트(Ctrl+K), 필터 칩

## 4.2 레이아웃 구조

```
+---------------------------------------------------------------------+
|  Tax Workbench   [kimtax v]   [Ctrl+K] [필터 토글] [+ 새 업무]         |
+---------------------------------------------------------------------+
|                                                                       |
|  +- 대시보드 요약 패널 (접이식) -----------------------------------+   |
|  |                                                                |   |
|  |  +----------+ +----------+ +----------+ +------------------+  |   |
|  |  | 전체 진행률| | 오늘 마감 | | 초과 업무 | | 담당자별 워크로드 |  |   |
|  |  |  72%     | |   5건    | |  12건    | | kimtax  45건     |  |   |
|  |  +----------+ +----------+ +----------+ +------------------+  |   |
|  |                                                                |   |
|  |  [VIP 미배정 2건]  [이번주 마감 15건]  [7일+ 체류 8건]           |   |
|  +----------------------------------------------------------------+   |
|                                                                       |
+---------------------------------------------------------------------+
|  필터 칩: [상태: 진행중 x] [담당자: kimtax x] [+ 필터 추가]            |
|  퀵필터: [내 업무] [오늘 마감] [초과] [VIP]                            |
+---------------------------------------------------------------------+
|  [전체 1,234] [할일 45] [진행 128] [완료 890] [보류 171]              |
+--+--+--------+--------+------+------+---------+------+----+---------+
|CB|# |업체명   | 세목   | 상태  |담당자 | 마감일   | 체류  |태그 | ...   |
+--+--+--------+--------+------+------+---------+------+----+---------+
|V |1 |(주)한빛 | 법인세  | 진행 |kimtax| D-3     | 2일  |VIP | ...   |
|  |2 |이영수   | 소득세  | 할일 |  -   | 03/31   | 5일  |    | ...   |
|  |  |  ... (가상 스크롤 - 10만 행, 서버 호출 없음, 60fps) ...         |
+--+--+--------+--------+------+------+---------+------+----+---------+
|  선택 2건 | 필터 2개 | 행 ~230/1,234 | 동기화: 3초전                  |
+---------------------------------------------------------------------+
```

**레이아웃 핵심 결정:**

대시보드 요약 패널 (v4 신규 - 엑셀과의 핵심 차별점):
- **전체 진행률**: 완료/전체 비율 프로그레스 바 (WEHAGO T 벤치마킹)
- **오늘 마감**: 빨간색 카운트, 클릭 시 해당 업무만 필터 (Karbon "My Work" 벤치마킹)
- **초과 업무**: 마감일 지난 미완료 건수, 클릭 시 필터 (TaxDome 체류 시간 벤치마킹)
- **담당자별 워크로드**: 막대 그래프로 팀 업무 분배 한눈에 (Karbon 팀 대시보드 벤치마킹)
- **경고 칩**: VIP 미배정, 이번주 마감, 장기 체류 등 도메인 규칙 기반 알림
- 접이식: 현황 파악 후 접어서 테이블 작업 공간 확보 가능

퀵필터 (v4 신규):
- [내 업무]: 현재 사용자 담당만 (Karbon "My Work" 벤치마킹)
- [오늘 마감]: dueDate = today
- [초과]: dueDate < today AND status != DONE
- [VIP]: Client.tier = VIP
- 클라이언트 사이드 필터이므로 즉각 반응 (<10ms)

**업체명 클릭 -> Client 포커스 뷰 (v4 신규):**
업체명 "(주)한빛" 클릭 시 필터가 자동으로 해당 업체만 표시. 대시보드 패널이 Client 요약으로 전환.
별도 페이지가 아니라 **같은 테이블의 필터 상태 변경**이다.

**새 업무 생성 다이얼로그 (Ctrl+N 또는 [+ 새 업무] 버튼):**
- Client 선택 -> 도메인 규칙 즉시 반영 (VIP -> 담당자 필수 경고, INACTIVE 선택 불가)
- FILING 선택 시 마감일 자동 설정
- [+ 새 고객] 인라인 생성 링크

**우측 서랍 (Spacebar 또는 행 클릭):**
- [상세] [이력] [메모] 탭
- 변경 이력: 타임라인 형태, 필드별 이전/이후 값 색상 구분
- "더 보기" 버튼으로 과거 이력 점진적 로딩

**커맨드 팔레트 (Ctrl+K):**
- 검색 또는 이동, 최근 항목, 작업 단축키 표시
- cmdk v1 사용 (Linear과 동일 라이브러리)

**커스텀 검색 오버레이 (Ctrl+F):**
- 우측 상단, Chrome Ctrl+F와 동일한 위치
- 클라이언트 메모리에서 즉시 검색 (~15ms)
- 모든 컬럼 동시 검색, 매칭 행 하이라이트, 가상 스크롤 자동 이동

## 4.3 편집 모드 전환 (Excel/Sheets 모델)

```
[기본] --클릭--> [선택됨] --Enter/F2/더블클릭--> [편집중]
  ^                |                               |
  |                |<--Escape------------------------+
  +---Escape/외부클릭/Enter(저장)-------------------+
```

| 상태 | 시각적 표현 |
|------|-----------|
| 기본 | 텍스트만 표시. 호버 시 `bg-gray-50` + 편집 가능 커서 |
| 선택됨 | 2px 파란 테두리 (`ring-2 ring-blue-500`), 연한 파랑 배경 |
| 편집중 | 인풋 필드 표시, 흰색 배경, 블링킹 커서 |
| 저장중 | 200ms 초록 플래시 -> "Saved" 페이드아웃 |
| 오류 | 빨간 테두리, 빨간 배경 틴트, 인라인 오류 메시지 |

**셀 에디터 타입:**

| 데이터 타입 | 에디터 컴포넌트 | 트리거 |
|-----------|---------------|--------|
| 텍스트 | `<input type="text">` | F2 / 더블클릭 / 타이핑 시작 |
| 상태(Enum) | Radix Select 드롭다운 | 클릭 또는 1~4 숫자키 |
| 담당자 | Combobox (자동완성) | 클릭 또는 타이핑 |
| 마감일 | react-day-picker 캘린더 | 클릭 또는 타이핑 |
| 태그 | Multi-select Combobox + 칩 | 클릭 |
| 메모 | Popover 확장 텍스트영역 | 더블클릭 |
| 체크박스 | 체크박스 토글 | 싱글 클릭 or Space |

**저장 패턴: Optimistic Auto-Save**
1. Enter/Tab/blur 시 즉시 로컬 상태 반영 (Optimistic)
2. 300ms 디바운스로 batch PATCH API 호출
3. 실패 시 롤백 + toast.error
4. 충돌(409) 시 toast.warning + 3-way merge UI

## 4.4 키보드 단축키 (3-Tier 체계, Excel/Sheets 벤치마킹)

**Tier 1 - 기본 네비게이션 (Excel 동일):**

| 키 | 동작 |
|----|------|
| `Arrow Keys` | 셀 간 이동 |
| `Enter` | 편집 확정 + 아래로 이동 |
| `Shift+Enter` | 편집 확정 + 위로 이동 |
| `Tab` / `Shift+Tab` | 다음/이전 편집 가능 셀 |
| `F2` | 현재 셀 편집 모드 진입 |
| `Escape` | 편집 취소 / 선택 해제 |
| `Delete` / `Backspace` | 셀 내용 삭제 |
| `Home` / `End` | 행 처음/끝으로 |
| `Ctrl+Home` / `Ctrl+End` | 테이블 처음/끝으로 |
| `Space` | 체크박스 토글 / 우측 서랍 열기 |

**Tier 2 - 범위 선택 & 조작:**

| 키 | 동작 |
|----|------|
| `Shift+Arrow` | 범위 선택 확장 |
| `Ctrl+Shift+End` | 현재 셀~끝까지 선택 |
| `Ctrl+A` | 전체 선택 |
| `Ctrl+C` | 선택 범위 클립보드 복사 (TSV 포맷) |
| `Ctrl+V` | 붙여넣기 (단일 셀 즉시, 범위는 미리보기) |
| `Ctrl+Z` / `Ctrl+Y` | 실행 취소 / 다시 실행 |

**Tier 3 - 커맨드 & 도메인 특화:**

| 키 | 동작 |
|----|------|
| `Ctrl+K` | 커맨드 팔레트 열기 |
| `Ctrl+F` | 커스텀 검색 오버레이 |
| `Ctrl+N` | 새 업무 생성 |
| `Ctrl+Shift+E` | CSV 내보내기 |
| `/` | 필터 바 포커스 |
| `Ctrl+H` | 우측 서랍 토글 (이력) |
| `1`~`4` (상태 셀) | 상태 직접 변경 (1=할일 2=진행 3=완료 4=보류) |

## 4.5 색상 시스템

**상태(Status) 배지 (Linear 스타일):**

| 상태 | 아이콘 | 색상 | 배지 스타일 |
|------|--------|------|-----------|
| TODO | 빈 원 | Gray #6B7280 | `bg-gray-100 text-gray-600` pill |
| IN_PROGRESS | 반원 채움 | Blue #3B82F6 | `bg-blue-50 text-blue-700` pill |
| DONE | 체크 원 | Green #10B981 | `bg-green-50 text-green-700` pill |
| HOLD | 일시정지 원 | Amber #F59E0B | `bg-amber-50 text-amber-700` pill |

**마감일 긴급도:**

| 상태 | 색상 | 표시 |
|------|------|------|
| 초과 (overdue) | Red #EF4444 | "3일 초과" + 경고 아이콘 |
| 오늘 (due today) | Orange #F97316 | "오늘 마감" 볼드 |
| 이번주 (1-7일) | Amber #F59E0B | "D-5" |
| 여유 (7일+) | Gray #6B7280 | "03/25" 기본 |
| 미설정 | Light Gray #D1D5DB | "미설정" 이탤릭 |

**Tier/VIP 표시 (Monday.com 스타일):**

| Tier | 표시 | 행 왼쪽 보더 |
|------|------|------------|
| VIP | 금색 별 아이콘 + "VIP" 뱃지 | 3px 금색 보더 |
| PREMIUM | 보라색 다이아몬드 | 3px 보라색 보더 |
| BASIC | 표시 없음 (기본) | 보더 없음 |

## 4.6 충돌 해결 UI (Conflict Resolution)

다른 사용자가 동일 항목 수정 시:
- 필드별 원본 값 / 내 변경 / 서버 현재 값 3-way 비교
- [내 변경 적용] [서버 값 유지] [직접 선택] 3가지 옵션

## 4.7 Bulk Import UI 플로우 (CSV/엑셀 대량 등록)

4단계:
1. **파일 업로드**: 드래그앤드롭 또는 클릭 선택, 템플릿 다운로드 제공
2. **컬럼 매핑 미리보기**: 파일 컬럼 -> 시스템 필드 자동 추론 + 수동 조정
3. **검증 결과 + 실행**: 성공/경고/오류 건수 표시, "오류 제외하고 등록" 옵션
4. **진행률**: 청크별 처리 현황, 백그라운드 진행 가능

## 4.8 엑셀 복사/붙여넣기

**원칙: 단일 셀은 즉시, 범위는 확인 후**

- 단일 셀 Ctrl+V: 즉시 반영, Ctrl+Z로 취소, 도메인 규칙 위반 시 빨간 테두리
- 범위 Ctrl+V (2행 이상): PastePreviewDialog -> 컬럼 매핑 확인 -> 검증 -> 적용/취소
- 붙여넣기 데이터에도 비즈니스 규칙 적용 (VIP 담당자, INACTIVE 제한, bizNo 형식 등)

## 4.9 토스트 알림 (Sonner)

| 시나리오 | 패턴 | 자동 닫힘 |
|---------|------|----------|
| 셀 저장 성공 | `toast.success('저장됨')` | 2초 |
| 저장 실패 | `toast.error('저장 실패', { action: '재시도' })` | 수동 닫기 |
| 충돌 감지 | `toast.warning('다른 사용자가 수정함', { action: '새로고침' })` | 수동 닫기 |
| Bulk 작업 | `toast.promise(fn, { loading, success, error })` | 완료 후 4초 |

## 4.10 다크 모드

- CSS 커스텀 프로퍼티로 시맨틱 색상 토큰 정의 (light/dark 자동 전환)
- 커맨드 팔레트에서 토글 가능
- localStorage에 선호 저장, 기본값은 시스템 설정 따름
- 인쇄 시에는 항상 라이트 모드 (`@media print`)

## 4.11 반응형 + 컬럼 커스터마이징

- 컬럼 드래그 리사이즈: TanStack Table 내장 `columnResizeMode: "onEnd"`
- 컬럼 표시/숨김: 헤더 우클릭 메뉴 또는 설정 패널
- 컬럼 순서 재배치: @dnd-kit 드래그앤드롭
- 컬럼 고정: 체크박스+행번호 좌측 sticky
- 사용자 설정 localStorage 저장: 컬럼 순서, 너비, 표시 여부 -> 새로고침 유지
- 최소 1280px ~ 무제한, flexbox 기반 자동 확장

> **v4.2 보완**: 컬럼 커스터마이징 구현 상세는 [Plan-06-Extensibility.md](Plan-06-Extensibility.md) 참조

## 4.12 접근성: WCAG 2.1 AA

**테이블 접근성:**
- `role="grid"`: 스크린리더에 데이터 격자임을 전달
- `aria-rowcount`: 가상 스크롤에서 실제 전체 행 수 알림
- `aria-rowindex`: 가상화된 행의 실제 위치
- `aria-sort`: 정렬 상태
- Roving tabindex: Arrow로 셀 이동, Tab은 격자를 빠져나감

**키보드 전용 사용 플로우:**
Tab -> 헤더 도구바 순회 -> Tab -> 테이블 격자 진입 -> Arrow Keys -> F2 -> Enter -> Escape -> Tab -> 하단 상태바
모든 인터랙션이 **마우스 없이 완결** 가능.

**색상 외 정보 전달:**
- 상태: 아이콘 형태 (빈원/반원/체크원/일시정지) + 텍스트 라벨
- 마감: "3일 초과"/"D-5" 텍스트 + 경고 아이콘
- VIP: 별 아이콘 + "VIP" 텍스트 뱃지
- 저장: 토스트 메시지 + `role="alert"`

**포커스 관리:**
- 가시적 포커스 링: `focus-visible:ring-2 focus-visible:ring-blue-500`
- 모달/서랍: 포커스 트랩 (Radix Dialog 자동), 닫을 때 트리거로 복귀
- toast: `role="alert"` + `aria-live="polite"`

## 4.13 프론트엔드 컴포넌트 아키텍처

**핵심 원칙: 의존 방향은 항상 Feature -> Shared, 절대 역방향 없음**

```
features/workbench/ --> shared/components/ui/
features/audit/     --> shared/hooks/
features/bulk/      --> shared/lib/api-client

features/workbench/ X-> features/audit/    (금지: feature 간 직접 의존)
```

**Feature 간 통신은 항상 상태(Store)를 통해:**
```
WorkbenchTable -> Zustand(selectedWorkItemId) <- AuditDrawer
```

**프로덕션급 안정성 패턴:**

| 패턴 | 구현 | 왜 필요한가 |
|------|------|-----------|
| Error Boundary | 각 Feature 모듈을 감싸기 | 서랍 에러 -> 테이블은 계속 동작 |
| Loading 상태 | Suspense + fallback 스켈레톤 | 네트워크 지연 시 레이아웃 유지 |
| Optimistic Rollback | 실패 시 이전 상태 복원 | 혼란 방지 |
| AbortController | 페이지 이탈 시 fetch 취소 | 메모리 누수/경쟁 조건 방지 |
| React.memo | 행 컴포넌트 메모이제이션 | 10만 행 중 1행 편집 시 다른 행 리렌더 방지 |
| useDeferredValue | 검색/필터 입력 시 테이블 지연 | 입력 반응성 우선 |

## 4.14 빈 상태(Empty State) & 범위 선택 요약

**빈 상태:**

| 상태 | 표시 |
|------|------|
| 데이터 없음 (최초) | 아이콘 + "아직 업무가 없습니다" + [새 업무 만들기] CTA |
| 필터 결과 없음 | 돋보기+X 아이콘 + "검색 결과가 없습니다" + [필터 초기화] 링크 |
| 오류 | 경고 아이콘 + "데이터를 불러오지 못했습니다" + [다시 시도] 버튼 |

**범위 선택 시 상태바 요약:**

| 컬럼 타입 | 선택 시 상태바 표시 |
|----------|-------------------|
| 숫자 (체류일수 등) | 합계, 평균, 개수 |
| 텍스트 (업체명 등) | 개수만 |
| Enum (상태, 유형) | 개수 + 값별 분포 |
| 날짜 (마감일) | 개수, 가장 빠른/늦은 날짜 |

---

## 5. 프론트엔드 디렉토리 구조

```
frontend/
+-- src/
|   +-- app/                          # App 진입점, 라우터, 프로바이더
|   |   +-- App.tsx
|   |   +-- providers.tsx
|   |   +-- routes.tsx
|   |
|   +-- features/                     # 기능(도메인) 단위 모듈
|   |   +-- workbench/               # 워크벤치 대시보드 (핵심)
|   |   |   +-- components/
|   |   |   |   +-- DashboardSummary.tsx
|   |   |   |   +-- QuickFilters.tsx
|   |   |   |   +-- AlertChips.tsx
|   |   |   |   +-- ClientFocusHeader.tsx
|   |   |   |   +-- WorkbenchTable.tsx
|   |   |   |   +-- InlineEditCell.tsx
|   |   |   |   +-- StatusBadge.tsx
|   |   |   |   +-- FilterChips.tsx
|   |   |   |   +-- StatusTabs.tsx
|   |   |   |   +-- SearchOverlay.tsx
|   |   |   |   +-- CommandPalette.tsx
|   |   |   |   +-- ConflictDialog.tsx
|   |   |   |   +-- StatusBar.tsx
|   |   |   |   +-- ContextMenu.tsx          # v4.2 신규
|   |   |   |   +-- ColumnSettingsPanel.tsx   # v4.2 신규
|   |   |   +-- hooks/
|   |   |   |   +-- useWorkItemIndex.ts
|   |   |   |   +-- useDashboardStats.ts
|   |   |   |   +-- useDeltaSync.ts
|   |   |   |   +-- useInlineEdit.ts
|   |   |   |   +-- useKeyboardNav.ts
|   |   |   |   +-- useCellSelection.ts
|   |   |   |   +-- useOptimisticUpdate.ts
|   |   |   |   +-- useContextMenu.ts        # v4.2 신규
|   |   |   |   +-- useColumnSettings.ts     # v4.2 신규
|   |   |   +-- types.ts
|   |   |   +-- index.tsx
|   |   |
|   |   +-- audit/                   # 변경 이력
|   |   |   +-- components/
|   |   |   |   +-- AuditDrawer.tsx
|   |   |   |   +-- AuditTimeline.tsx
|   |   |   |   +-- FieldDiff.tsx
|   |   |   +-- hooks/
|   |   |       +-- useAuditHistory.ts
|   |   |
|   |   +-- bulk-import/             # 대량 등록
|   |   |   +-- components/
|   |   |   |   +-- ImportDialog.tsx
|   |   |   |   +-- ProgressBar.tsx
|   |   |   +-- hooks/
|   |   |       +-- useBulkImport.ts
|   |   |
|   |   +-- client/                  # 고객사 관리
|   |       +-- components/
|   |       |   +-- ClientDialog.tsx
|   |       |   +-- ClientSelect.tsx
|   |       |   +-- ClientFocusView.tsx
|   |       +-- hooks/
|   |           +-- useClients.ts
|   |
|   +-- shared/                      # 공용 유틸/컴포넌트
|   |   +-- components/
|   |   |   +-- ui/                  # shadcn/ui 컴포넌트
|   |   +-- hooks/
|   |   |   +-- useDebounce.ts
|   |   +-- lib/
|   |   |   +-- api-client.ts
|   |   |   +-- idb-cache.ts
|   |   +-- types/
|   |       +-- api.ts
|   |
|   +-- stores/                      # Zustand 스토어
|       +-- work-item-index.ts
|       +-- ui-store.ts
|       +-- user-store.ts
|       +-- column-settings-store.ts  # v4.2 신규
|
+-- index.html
+-- tailwind.config.ts
+-- tsconfig.json
+-- vite.config.ts
+-- package.json
```

## 4.15 알림/알림 시스템 (Notification System)

> v4.3 신규 — 3-Agent 시뮬레이션 피드백 반영
> "알람이 되게 부족하다. 어떻게 띄울 건지, 뭘로 띄울 건지"

### 3계층 알림 체계

| 계층 | 위치 | 트리거 | 표시 방식 |
|------|------|--------|----------|
| **L1 - 인라인 경고** | 테이블 행/셀 내 | 도메인 규칙 위반 상시 | 행 배경색 + 아이콘 + 툴팁 |
| **L2 - 토스트 알림** | 우하단 스택 | 사용자 액션 결과 | Sonner toast (성공/경고/오류) |
| **L3 - 알림 센터** | 헤더 벨 아이콘 드롭다운 | 시간 기반 이벤트 | 알림 목록 + 읽음/안읽음 + 뱃지 카운트 |

### L1 - 인라인 경고 (테이블 내 상시 표시)

행 배경 조건부 색상:

| 조건 | 행/셀 스타일 | 아이콘 | 툴팁 |
|------|-----------|--------|------|
| VIP 미배정 | `bg-amber-50` | ⚠️ | "VIP 고객 담당자 미배정" |
| 마감 초과 | `bg-red-50` | 🔴 | "마감일 N일 초과" |
| D-3 이내 | `bg-orange-50` | 마감일 셀 주황색 펄스 dot | "마감 D-N" |
| INACTIVE 업무 | `bg-gray-100` + 취소선 | 🚫 | "비활성 고객" |
| HOLD 7일+ | `bg-yellow-50` | ⏸️ | "보류 7일 경과" |

### L2 - 토스트 알림 (Sonner 확장)

기존 §4.9를 확장:

| 이벤트 | 토스트 타입 | 내용 | 액션 버튼 | 자동 닫힘 |
|--------|-----------|------|----------|----------|
| 셀 저장 성공 | success | "저장됨" | - | 2초 |
| 저장 실패 | error | "저장 실패: {이유}" | [재시도] | 수동 |
| 동시 수정 충돌 | warning | "다른 사용자가 수정함" | [새로고침] [내 값 적용] | 수동 |
| 마감 D-day 도래 | info | "오늘 마감 업무 5건" | [바로 보기] | 10초 |
| 상태 자동 변경 | info | "Client 비활성화 → 3건 보류 전환" | [확인] | 5초 |
| Bulk Import 완료 | promise | "4,000건 성공, 1,000건 실패" | [오류 상세] | 수동 |
| 도메인 규칙 위반 | error | "VIP 고객은 담당자 지정 필수" | - | 5초 |
| 행 삭제 완료 | success | "3건 삭제됨" | [실행 취소] | 5초 |

### L3 - 알림 센터 (헤더 벨 아이콘)

```
+-- [🔔 3] 클릭 시 드롭다운 ----------------+
| 알림 센터                      [모두 읽음] |
|--------------------------------------------|
| 🔴 마감 초과 12건                  방금 전 |
|    법인세 3건, 소득세 5건, ...              |
|    [바로 보기]                             |
|--------------------------------------------|
| ⚠️ VIP 미배정 2건                 5분 전   |
|    (주)한빛, 삼성전자                       |
|    [담당자 배정]                           |
|--------------------------------------------|
| ℹ️ parkacct님이 3건 수정          10분 전   |
|    [변경 이력 보기]                        |
+--------------------------------------------+
```

**알림 데이터 소스:**
- 30초 폴링(`/changes?since=`) 시 함께 계산
- 클라이언트 사이드에서 인메모리 데이터 기반 집계
- localStorage에 읽음 상태 저장 (`tw-notification-read`)

**구현 컴포넌트:**
- `NotificationCenter.tsx`: 벨 아이콘 + 뱃지 + Popover 드롭다운
- `NotificationItem.tsx`: 개별 알림 항목 (아이콘, 메시지, 시간, 액션 버튼)
- `notification-store.ts`: Zustand 스토어 (알림 목록, 읽음 상태, 카운트)
- `useNotifications.ts`: 30초 폴링 시 알림 계산 훅

---

## 4.16 인터랙션 디자인 (Hover / Animation / Micro-interaction)

> v4.3 신규 — "마우스 오버로 클릭 가능한 객체인지 판단도 빠져있고, 독창적이고 애니메이션 요소가 부족하다"

### A. 호버 상태 (모든 클릭 가능 요소 필수)

**원칙: 클릭 가능한 모든 요소는 hover 시 시각적 변화가 있어야 한다.**

| 요소 | 기본 상태 | 호버 상태 | 전환 시간 |
|------|----------|----------|----------|
| 테이블 행 | `bg-white` | `bg-gray-50` + 좌측 3px accent border 슬라이드인 | 150ms ease |
| 편집 가능 셀 | 텍스트만 | `bg-blue-50/30` + 연필 아이콘 fade-in (우상단) | 200ms |
| 버튼 (Primary) | `bg-blue-600` | `bg-blue-700` + `scale(1.02)` + `shadow-lg` | 150ms |
| 버튼 (Ghost) | `transparent` | `bg-gray-100` + text darken | 100ms |
| 상태 뱃지 | pill 고정 | `scale(1.05)` + `shadow-sm` + `cursor: pointer` | 150ms |
| 업체명 링크 | `text-gray-900` | `text-blue-600` + underline + `cursor: pointer` | 100ms |
| 대시보드 카드 | `shadow-sm` | `shadow-md` + `translateY(-2px)` + border-color 변경 | 200ms |
| 퀵필터 칩 | `bg-gray-100` | `bg-gray-200` + `ring-1 ring-gray-300` | 100ms |
| 헤더 정렬 | 텍스트만 | `bg-gray-100` + 정렬 아이콘 표시 | 150ms |
| 아이콘 버튼 | `opacity-60` | `opacity-100` + `bg-gray-100` rounded | 100ms |
| 탭 (비활성) | `text-gray-500` | `text-gray-700` + `bg-gray-50` | 100ms |
| 드롭다운 항목 | `bg-white` | `bg-blue-50` + `text-blue-700` | 100ms |

### B. 애니메이션 & 마이크로인터랙션

**원칙: 모든 상태 전환에 시각적 피드백. "무언가 일어나고 있다"는 느낌.**

| 인터랙션 | 애니메이션 | 구현 방식 |
|---------|-----------|----------|
| 셀 저장 완료 | 초록 체크마크 ripple → fade out | CSS `@keyframes`: `scale(0)→(1.2)→(1)` + opacity |
| 행 추가 | 새 행 slide-down + highlight flash | `height: 0→auto` + `bg-green-50` flash 500ms |
| 행 삭제 | slide-left + opacity fade | `translateX(0)→(-100%)` + opacity 300ms |
| 상태 변경 | 아이콘 morph (빈원→반원→체크원) | SVG path transition 300ms |
| 서랍 열기/닫기 | 우측 slide-in + backdrop blur | `translateX(100%)→0` + `backdrop-filter` 300ms |
| 필터 적용 | 테이블 행 stagger fade-in | 각 행 20ms delay, `opacity: 0→1` |
| 대시보드 숫자 | 카운트업 애니메이션 | `requestAnimationFrame` 숫자 보간 500ms |
| 로딩 | 스켈레톤 shimmer | `linear-gradient` 애니메이션 1.5s infinite |
| 컬럼 리사이즈 | 구분선 하이라이트 + 실시간 너비 | `will-change: width` |
| 에러 발생 | 셀 shake + 빨간 flash | `translateX` 진동 3회 200ms |
| 토스트 등장 | slide-up + spring 바운스 | `cubic-bezier(0.34, 1.56, 0.64, 1)` |
| 체크박스 토글 | SVG path draw | `stroke-dasharray` transition 200ms |
| 알림 뱃지 | 숫자 변경 시 bounce | `scale(1)→(1.3)→(1)` 300ms |

### C. 커서 시스템

**원칙: 커서가 요소의 인터랙션 타입을 즉시 알려준다.**

| 요소 | 커서 |
|------|------|
| 편집 가능 셀 (기본) | `cursor: cell` |
| 편집 중 셀 | `cursor: text` |
| 클릭 가능 버튼/링크 | `cursor: pointer` |
| 컬럼 리사이즈 핸들 | `cursor: col-resize` |
| 드래그 가능 행 | `cursor: grab` → `cursor: grabbing` |
| 로딩 중 | `cursor: progress` |
| 비활성/비허용 | `cursor: not-allowed` + `opacity: 0.5` |

### D. 포커스 상태 (키보드 접근성)

| 요소 | 포커스 스타일 |
|------|-------------|
| 셀 (선택) | `ring-2 ring-blue-500 ring-offset-1` |
| 셀 (편집) | `ring-2 ring-blue-600` + 흰색 배경 |
| 버튼 | `ring-2 ring-blue-500 ring-offset-2` |
| 드롭다운 | `ring-2 ring-blue-500` |

---

## 4.17 조건부 서식 (Conditional Formatting)

> v4.3 신규 — "조건부 서식도 없다"

### 도메인 규칙 기반 자동 조건부 서식

사용자가 규칙을 정의하지 않아도 도메인 지식 기반으로 자동 적용:

| 우선순위 | 조건 | 적용 대상 | 스타일 |
|---------|------|----------|--------|
| 1 | 마감 초과 (overdue) | 마감일 셀 | `bg-red-100 text-red-700 font-bold` |
| 2 | 마감 D-3 이내 | 마감일 셀 | `bg-orange-50 text-orange-700` + 펄스 dot |
| 3 | VIP 고객 | 행 전체 | 좌측 3px `border-amber-400` + ⭐ 아이콘 |
| 4 | 상태=DONE | 행 전체 | `text-gray-400` + 미세 취소선 (line-through) |
| 5 | 상태=HOLD | 행 전체 | `bg-amber-50/30` |
| 6 | 담당자 미배정 | 담당자 셀 | `bg-yellow-50` + "미배정" italic |
| 7 | 체류 7일+ | 체류 셀 | `text-red-600 font-bold` |
| 8 | INACTIVE 고객 업무 | 행 전체 | `bg-gray-100 opacity-60` |

### 사용자 커스텀 조건부 서식 (Phase 5)

설정 패널에서 사용자가 직접 규칙 추가:

```
[+ 규칙 추가]
  필드: [마감일 v]  조건: [보다 작음 v]  값: [오늘+7]
  스타일: [배경색: 노란색 v]
  적용 대상: [행 전체 / 해당 셀 v]

저장된 규칙:
  1. 마감일 < 오늘+7 AND 상태 ≠ 완료 → 행 배경 노란색  [편집] [삭제]
  2. 체류일 > 14 → 체류 셀 빨간 볼드                    [편집] [삭제]
```

- localStorage 저장 (`tw-conditional-formats`)
- 도메인 자동 서식보다 사용자 서식이 우선 적용

---

> **v4.3 변경사항**: §4.15 알림 시스템(3계층), §4.16 인터랙션 디자인(hover/animation/cursor), §4.17 조건부 서식 추가. 3-Agent 시뮬레이션 결과 + 사용자 직접 피드백 반영.
