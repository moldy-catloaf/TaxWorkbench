# Plan-02: 아키텍트 설계 (Architect)

> Tax Workbench Implementation Plan v4.1 - Section 2
> 전체 인덱스: [Plan.md](Plan.md)

## 2.0 기술적 철학 (Architectural Philosophy)

> **"부작용 없는 경계, 증명 가능한 정합성, 삭제 가능한 코드"**

이 프로젝트의 모든 설계 결정은 세 가지 원칙에서 출발한다:

**1. 부작용 없는 경계 (Side-Effect-Free Boundaries)**
모든 계층 사이에는 명시적 계약(인터페이스)이 존재하고, 한 계층의 변경이 다른 계층에 전파되지 않아야 한다. DB를 바꿔도 도메인은 모른다. 프레임워크를 바꿔도 비즈니스 규칙은 흔들리지 않는다. 이것은 Hexagonal Architecture를 선택한 이유이자, Notice가 말하는 "지속 가능성"의 핵심이다.

**2. 증명 가능한 정합성 (Provable Consistency)**
"정합성을 보장합니다"라고 말하는 것과, 테스트 코드로 증명하는 것은 다르다. 레이스 컨디션 6가지를 분석만 한 것이 아니라, 각각에 대한 통합 테스트가 존재해야 한다. Optimistic Lock이 실제로 409를 반환하는지, SELECT FOR UPDATE가 실제로 경쟁 조건을 차단하는지, 코드가 증명해야 한다.

**3. 삭제 가능한 코드 (Deletable Code)**
좋은 아키텍처의 척도는 코드를 추가하기 쉬운 것이 아니라, **삭제하기 쉬운 것**이다. 커맨드 팔레트를 삭제해도 테이블이 깨지지 않는다. 대시보드를 삭제해도 인라인 편집이 깨지지 않는다. 각 feature 모듈이 독립적으로 존재하고, 의존 방향이 항상 바깥->안쪽(어댑터->도메인)이므로, 어떤 기능이든 안전하게 추가하고 제거할 수 있다.

이 세 원칙이 README의 Architectural Rationale 섹션의 골자가 된다.

## 2.1 아키텍처 패턴

**Hexagonal Architecture (Ports & Adapters)** 를 채택한다.

이유:
- Notice가 요구하는 "특정 기술 스택 변화에 비즈니스 로직이 흔들리지 않는" 설계에 가장 부합
- DB, Web Framework, 외부 서비스가 모두 **어댑터**로 격리되어, Spring Boot 4.x -> 다른 프레임워크 전환 시에도 도메인 계층 무변경
- 단순 Layered CRUD가 아닌, 의도적이고 이유 있는 구조

**구체적 유연성 증명** (README에서 서술):
```
"EventPublisher 어댑터를 교체하면..."

현재: SpringEventPublisherAdapter
  -> @TransactionalEventListener로 인프로세스 이벤트

Phase 2: ServiceBusEventPublisherAdapter
  -> Azure Service Bus에 메시지 발행

변경되는 코드: adapter/out/event/ 1개 클래스
변경되지 않는 코드: domain/, application/ 전체
```
이것이 "부작용 없는 경계"의 실제 증명이다.

```
+--------------------------------------------------+
|                  Driving Adapters                 |
|  (REST Controller, CSV Export, Bulk Import API)   |
+---------------------+----------------------------+
                      | Input Ports (Use Cases)
+---------------------v----------------------------+
|              Application Layer                    |
|  (Use Cases: ManageWorkItem, ExportData,          |
|   BulkImport, AuditQuery)                         |
+---------------------+----------------------------+
                      |
+---------------------v----------------------------+
|              Domain Layer (Core)                  |
|  (Entities, Value Objects, Domain Services,       |
|   Domain Events, Business Rules)                  |
+---------------------+----------------------------+
                      | Output Ports (Repository interfaces)
+---------------------v----------------------------+
|                Driven Adapters                    |
|  (JPA Repository, Event Publisher,                |
|   File System Adapter)                            |
+--------------------------------------------------+
```

## 2.2 패키지 구조

```
backend/
+-- src/main/java/com/taxworkbench/
|   +-- domain/                          # 순수 도메인 (외부 의존성 ZERO)
|   |   +-- client/
|   |   |   +-- Client.java              # Aggregate Root
|   |   |   +-- ClientTier.java          # Enum (BASIC, PREMIUM, VIP)
|   |   |   +-- ClientType.java          # Enum (INDIVIDUAL, CORPORATE)
|   |   |   +-- ClientStatus.java        # Enum (ACTIVE, INACTIVE)
|   |   |   +-- BizNo.java              # Value Object (형식 검증 내장)
|   |   +-- workitem/
|   |   |   +-- WorkItem.java            # Aggregate Root
|   |   |   +-- WorkStatus.java          # Enum (TODO, IN_PROGRESS, DONE, HOLD)
|   |   |   +-- WorkType.java
|   |   |   +-- Priority.java
|   |   |   +-- WorkItemPolicy.java      # 도메인 서비스 (tier별 규칙 적용)
|   |   +-- user/
|   |   |   +-- User.java                # 사용자 (시드 데이터)
|   |   +-- audit/
|   |       +-- FieldChange.java         # Value Object
|   |       +-- ChangeLog.java           # Entity
|   |
|   +-- application/                     # Use Cases (Input Ports)
|   |   +-- port/
|   |   |   +-- in/                      # Driving ports (interfaces)
|   |   |   |   +-- ManageWorkItemUseCase.java
|   |   |   |   +-- BulkImportUseCase.java
|   |   |   |   +-- ExportUseCase.java
|   |   |   |   +-- AuditQueryUseCase.java
|   |   |   +-- out/                     # Driven ports (interfaces)
|   |   |       +-- WorkItemRepository.java
|   |   |       +-- ClientRepository.java
|   |   |       +-- ChangeLogRepository.java
|   |   |       +-- EventPublisher.java
|   |   +-- service/
|   |       +-- WorkItemService.java     # Use Case 구현체
|   |       +-- BulkImportService.java
|   |       +-- StreamingExportService.java
|   |       +-- AuditService.java
|   |
|   +-- adapter/                         # 외부 세계와의 접점
|   |   +-- in/
|   |   |   +-- web/
|   |   |       +-- WorkItemController.java
|   |   |       +-- ClientController.java
|   |   |       +-- ExportController.java
|   |   |       +-- dto/                 # Request/Response DTO
|   |   |       +-- advice/             # Global Exception Handler
|   |   +-- out/
|   |       +-- persistence/
|   |       |   +-- entity/             # JPA Entity (DB 매핑 전용)
|   |       |   +-- mapper/             # Domain <-> JPA Entity 매퍼
|   |       |   +-- WorkItemJpaRepository.java
|   |       |   +-- WorkItemRepositoryAdapter.java
|   |       +-- event/
|   |           +-- SpringEventPublisherAdapter.java
|   |
|   +-- config/                          # Spring Configuration
|       +-- WebConfig.java
|       +-- JpaConfig.java
|       +-- AsyncConfig.java
```

## 2.3 동시성 전략 (Consistency)

**Optimistic Locking + Conflict Resolution UI** 를 기본으로, **Client-WorkItem 교차점에서만 Pessimistic Lock** 을 사용한다.

| 계층 | 전략 | 상세 |
|------|------|------|
| DB | `@Version` 기반 Optimistic Lock | WorkItem.version 필드, 충돌 시 `OptimisticLockException` |
| API | ETag 헤더 활용 | Response에 version 기반 ETag, Request에 `If-Match` 헤더 |
| Frontend | 충돌 감지 -> 3-way merge UI | 내 변경 / 서버 현재값 / 원본값을 시각적으로 비교 |
| **특수** | **SELECT FOR UPDATE** | **Client INACTIVE 전환과 WorkItem 생성의 레이스 컨디션 방어** |

**레이스 컨디션 전수 분석:**

| # | 시나리오 | 위험도 | 방어 메커니즘 |
|---|---------|--------|-------------|
| 1 | 두 사용자가 같은 WorkItem 동시 편집 | 높음 | @Version Optimistic Lock + ETag + 3-way Merge UI |
| 2 | 편집 중 다른 사용자가 같은 행 수정 | 높음 | 델타 폴링 감지 -> 편집 중이면 토스트 경고, 저장 시 ETag 검증 |
| 3 | Bulk Import 중 개별 편집 | 낮음 | 청크별 별도 트랜잭션, 서로 독립 |
| 4 | Client INACTIVE 전환과 WorkItem 생성 교차 | **치명** | SELECT FOR UPDATE (Pessimistic Lock) |
| 5 | 같은 행 연속 빠른 편집 (디바운스 내) | 중간 | 프론트 300ms 디바운스로 변경 누적 -> 단일 PATCH |
| 6 | CSV Export 중 데이터 변경 | 낮음 | DB Cursor + Snapshot Isolation -> 시작 시점 스냅샷 일관성 |

**시나리오 4 상세 (가장 위험한 레이스 컨디션):**

```
사용자 A: Client#1 ACTIVE -> INACTIVE 변경 시도
사용자 B: Client#1에 새 WorkItem 생성 시도 (거의 동시)
```

Optimistic Lock만으로는 부족하다. WorkItem 생성 시 Client 상태를 읽는 것과 Client 상태가 변경되는 것 사이에 갭이 생기면 INACTIVE Client에 WorkItem이 생길 수 있다.

```java
@Transactional
public WorkItem create(CreateWorkItemCommand cmd) {
    // SELECT FOR UPDATE -> Client 행에 배타적 잠금
    Client client = clientRepository.findByIdForUpdate(cmd.clientId())
        .orElseThrow(() -> new ClientNotFoundException(cmd.clientId()));

    if (client.getStatus() == ClientStatus.INACTIVE) {
        throw new InactiveClientException(client.getId());
    }

    WorkItemPolicy.validate(client, cmd);
    return workItemRepository.save(WorkItem.create(client, cmd));
}
```

**프론트엔드 동시성 처리 흐름:**

```
편집 시작 -> Optimistic Update (즉시 UI 반영)
         -> 300ms 디바운스
         -> PATCH /work-items/{id} (ETag: "v3")
              +-- 200 OK -> version 갱신, toast.success
              +-- 409 Conflict -> 3-way Merge UI 표시
              |    +-- 내 변경 적용 -> 강제 PATCH (새 ETag)
              |    +-- 서버 값 유지 -> 로컬 롤백
              |    +-- 직접 선택 -> 사용자 결정
              +-- 412 Precondition Failed -> 동일 처리

델타 폴링 (30초) -> 변경된 행 감지
              +-- 편집 중이 아닌 행 -> 자동 머지 (인메모리 갱신)
              +-- 편집 중인 행 -> toast.warning("다른 사용자가 수정함")
                              -> 저장 시 ETag로 최종 검증
```

## 2.4 변경 이력 (Auditing) 전략

**별도 테이블 + 비동기 이벤트 기반 기록** 방식을 채택한다.

```
WorkItem 수정 -> Domain Event 발행 -> @TransactionalEventListener(AFTER_COMMIT) -> ChangeLog 비동기 저장
```

핵심 설계:
- **Main 트랜잭션과 분리**: 이력 저장이 메인 저장 성능에 0 영향
- **ChangeLog 테이블 파티셔닝**: `changed_at` 기준 월별 파티션 (대량 데이터 조회 성능 확보)
- **인덱스 전략**: `(work_item_id, changed_at DESC)` 복합 인덱스 -> 특정 WorkItem 이력 조회 최적화

> **아키텍트 판단**: Hibernate Envers 대신 직접 구현. Envers는 편리하지만 커스터마이징이 제한적이고, 필드 단위 세밀한 diff가 어려우며, 비동기 처리가 불가능하다.

#### "0.1ms의 지연도 주지 않는 구조" 증명

Notice가 요구하는 "0.1ms의 지연도 주지 않는"은 **목록 조회와 저장** 두 경로 모두에 해당한다. 각각 왜 0ms인지 구조적으로 증명한다.

**WRITE 경로 (WorkItem 저장 시 Audit 지연 = 0ms):**

```
PATCH /work-items/{id}
  |
  +-- 1. WorkItem UPDATE (메인 트랜잭션)
  +-- 2. COMMIT <- 여기서 HTTP 200 응답 반환
  |                 ^ 사용자 체감 응답은 여기서 끝
  |
  +-- 3. @TransactionalEventListener(phase = AFTER_COMMIT)
       -> ChangeLog INSERT (별도 트랜잭션, 비동기)
         ^ 이것은 HTTP 응답 이후에 실행됨
```

메인 트랜잭션에 Audit INSERT가 **포함되지 않는다**. AFTER_COMMIT은 커밋 이후 발화하므로, 메인 트랜잭션의 실행 시간에 0.0ms를 추가한다.

| 방식 | 메인 트랜잭션에 포함? | 추가 지연 |
|------|---------------------|----------|
| Envers | YES (같은 TX에 Audit INSERT) | +1~5ms |
| BEFORE_COMMIT | YES (같은 TX) | +1~5ms |
| **AFTER_COMMIT (우리)** | **NO (별도 TX, 비동기)** | **+0ms** |

**READ 경로 (WorkItem 목록 조회 시 Audit 지연 = 0ms):**

```sql
-- WorkItem 목록 조회 쿼리
SELECT w.* FROM work_item w WHERE w.status = 'IN_PROGRESS' ORDER BY w.due_date;
-- ChangeLog 테이블은 JOIN하지 않음 -> 쿼리에 존재하지 않음 -> 0ms

-- 이력 조회 쿼리 (별도 요청, 서랍 열 때만)
SELECT c.* FROM field_change_log c
  WHERE c.work_item_id = ?
  ORDER BY c.changed_at DESC LIMIT 20;
-- work_item_id + changed_at DESC 복합 인덱스 -> 인덱스 스캔 1회로 즉시 반환
```

ChangeLog 테이블은 WorkItem 테이블과 **물리적으로 완전히 분리**되어 있다. WorkItem 조회 쿼리에 ChangeLog가 등장하지 않으므로, ChangeLog가 1억 건이더라도 WorkItem 조회에 0ms 영향이다.

**수백만 건 이력의 조회 성능:**

인덱스 `(work_item_id, changed_at DESC)`가 핵심이다. 이 복합 인덱스로:
- 특정 WorkItem의 이력 조회 = B-Tree에서 work_item_id로 1회 탐색 -> 해당 WorkItem의 이력만 순차 스캔
- WorkItem 1개의 이력은 보통 10~100건 (필드 변경 횟수)
- 전체 ChangeLog가 500만 건이어도, 1개 WorkItem 이력 조회는 **항상 10~100건만 스캔**
- B-Tree 깊이 3~4에서 탐색 = ~0.01ms

**H2에서 파티셔닝 없이 가능한 이유:**
파티셔닝은 **테이블 전체를 스캔하는 쿼리**에서 효과적이다. 하지만 우리는 항상 `WHERE work_item_id = ?`로 조회하므로, 복합 인덱스만으로 파티셔닝과 동등한 접근 성능을 달성한다. 파티셔닝이 필요한 시점은 **월별 일괄 삭제(데이터 보관 정책)** 가 생겼을 때이며, 이는 PostgreSQL 전환 시 추가하면 된다.

## 2.5 데이터 로딩 아키텍처: Hybrid Preloaded Index

#### 왜 "스크롤 시 서버 호출"은 안 되는가

벤치마킹 결과, **Airtable, Linear, Google Sheets 모두 스크롤 시 서버를 호출하지 않는다.**

| 제품 | 전략 | 스크롤 시 서버 호출 |
|------|------|-------------------|
| Google Sheets | Canvas 렌더링 + 전체 데이터 클라이언트 보유 | X |
| Airtable | 전체 레코드 클라이언트 로드 + DOM 가상 스크롤 | X |
| Linear | IndexedDB 로컬 싱크 + WebSocket 델타 | X |

useInfiniteQuery 등으로 스크롤 시 서버 fetch를 하면:
- 빠른 스크롤(스크롤바 드래그) 시 row 500 -> 50,000 점프 -> 중간 데이터 없음 -> 빈 행 대량 노출
- 네트워크 지연 100~200ms 동안 빈 화면 = 사용자 체감 "버벅임"
- **Ctrl+F 완전히 깨짐**: DOM에 ~40행만 존재 -> 브라우저 Ctrl+F는 40행만 검색, 나머지 99,960행 검색 불가

#### 해결: 모든 요약 데이터를 클라이언트에 선로딩

```
+--------------+     초기 로딩          +------------------+
|   Backend    | ------------------->  |    Frontend       |
|              |  GET /api/work-items  |                   |
|  200k rows   |  /index (streaming)   |  In-Memory Store  |
|              |  gzip ~10MB           |  (200k summaries) |
|              |                       |                   |
|              | <-- 행 클릭 시에만 --> |  Virtual Scroll   |
|              |  GET /work-items/{id} |  (DOM ~40행)      |
|              |  (상세 데이터)          |                   |
|              |                       |  Client-side:     |
|              | <-- 30초 폴링 -->     |  - 검색 (~15ms)    |
|              |  /changes?since=ts    |  - 필터 (~10ms)    |
|              |  (델타 동기화)          |  - 정렬 (~100ms)   |
+--------------+                       +------------------+
```

**요약(summary) 필드** (행당 ~50~80 bytes):
```
{ id, clientName, bizNo, status, type, assignee, dueDate, tier, tags, priority, updatedAt }
```

#### Progressive Loading (사용자 체감 최소화)

**원칙: "로딩 중"이라는 느낌을 주지 않는다. 200ms 만에 작업을 시작할 수 있게 한다.**

| 단계 | 시점 | 동작 | 사용자 체감 |
|------|------|------|-----------|
| Instant | 0~200ms | 첫 1,000행 로드 | 테이블 즉시 표시. 스크롤, 편집, 필터 **모두 가능** |
| Stream | 200ms~8초 | NDJSON 스트리밍으로 나머지 행 도착 즉시 배열에 추가 | 상태바: "로딩 중 15,230 / 100,000" |
| Complete | ~8초 | 전체 로딩 완료 | 토스트: "전체 데이터 로딩 완료" |
| Cached | 재방문 | IndexedDB에서 즉시 로드 (~100ms) -> 서버에서 델타만 동기화 | **즉시 전체 데이터 사용 가능** |

**세무사 업무 패턴과의 적합성:**
세무사는 매일 같은 워크벤치를 열어 작업한다. 첫 방문의 5~10초는 1회만 발생하고,
이후 매일 아침 열 때는 IndexedDB 캐시로 ~100ms에 전체 데이터가 표시된다.
이것은 로컬 엑셀 파일을 여는 것과 거의 동일한 체감 속도.

#### NDJSON 스트리밍 안정성 (Index 로딩)

Notice가 말하는 "안정적으로 스트리밍"은 CSV Export만이 아니라, 10만 건 Index 로딩도 해당한다.

**서버 측 (Spring Boot):**
```java
@GetMapping(value = "/index", produces = "application/x-ndjson")
public ResponseEntity<StreamingResponseBody> streamIndex() {
    return ResponseEntity.ok()
        .header("X-Accel-Buffering", "no")
        .body(outputStream -> {
            try (Stream<WorkItemSummary> stream = repository.streamAllSummaries()) {
                ObjectMapper mapper = new ObjectMapper();
                stream.forEach(item -> {
                    try {
                        outputStream.write(mapper.writeValueAsBytes(item));
                        outputStream.write('\n');
                        outputStream.flush();
                    } catch (IOException e) {
                        throw new StreamingAbortedException(e);
                    }
                });
            }
        });
}
```

**Backpressure 처리:**
- 서버: `flush()` 시 TCP 버퍼가 가득 차면 자연스럽게 블로킹 -> DB에서 다음 행을 읽지 않음 -> **TCP 자체가 backpressure**
- 클라이언트: `fetch()` + `ReadableStream`으로 수신. 파싱 속도가 수신 속도를 따라가지 못하면 TCP window가 줄어들며 자동 조절
- 연결 끊김: 사용자가 페이지를 떠나면 `AbortController.abort()` -> 서버도 IOException으로 스트리밍 즉시 중단 -> DB Cursor 정리

**클라이언트 측 (React):**
```typescript
async function streamWorkItemIndex(
  onBatch: (items: WorkItemSummary[]) => void,
  signal: AbortSignal
) {
  const response = await fetch('/api/work-items/index', { signal });
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let batch: WorkItemSummary[] = [];

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop()!;

    for (const line of lines) {
      if (line.trim()) batch.push(JSON.parse(line));
    }

    if (batch.length >= 500) {
      onBatch(batch);
      batch = [];
    }
  }
  if (batch.length > 0) onBatch(batch);
}
```

**왜 500건 배치인가:**
- 매 행(1건)마다 `setState` -> React 리렌더 10만 회 = UI 프리징
- 전체(10만 건) 한번에 -> 파싱 완료까지 UI 업데이트 없음 = 사용자는 빈 화면
- **500건 배치**: ~5ms마다 UI 갱신 -> 사용자는 카운터가 올라가는 것을 봄 + UI 반응성 유지
- 오버헤드 분석: 10만 건 / 500 = 200회 setState. 각 setState에서 TanStack Virtual이 DOM 40행만 재계산 -> 충분히 빠름

#### 성능 수치 분석

| 항목 | 200k 행 기준 | 판정 |
|------|-------------|------|
| 전송 크기 (gzip) | ~8~15 MB | OK (세무사 사무실 유선 환경) |
| 메모리 (plain objects) | ~100~120 MB | OK (데스크탑 브라우저) |
| Array.filter() 200k건 | 3~15ms | 즉각 반응 |
| String.includes() 검색 200k건 | 10~25ms | 즉각 반응 |
| Array.sort() 200k건 | 50~150ms | 한 번만, Web Worker 가능 |
| 가상 스크롤 DOM 크기 | ~40행 고정 | 60fps 보장 |

## 2.6 대량 처리 & 스트리밍 전략 (Scalability & Streaming)

**Bulk Insert:**
- `JdbcTemplate.batchUpdate()` 사용 (JPA saveAll의 N+1 문제 회피)
- 청크 단위 처리 (1,000건씩 커밋) -> 메모리 사용량 일정 유지
- 진행률 API 제공 (`/api/bulk-import/{jobId}/progress`)

**CSV Export:**
- `StreamingResponseBody` + Cursor 기반 DB 조회
- ResultSet을 한 행씩 읽어 즉시 HTTP Response로 flush
- 전체 데이터를 메모리에 적재하지 않음 -> 10만 건도 안정적

**"현재 필터링된" 조건 연결 (클라이언트 -> 서버):**

```
프론트 필터 상태 (Zustand)          서버 Export API
+----------------------+        +----------------------+
| status: [IN_PROGRESS]|        | GET /api/work-items/ |
| assignee: "김세무"    |  --->  | export?              |
| dueDate: < 2026-03-10|        |   status=IN_PROGRESS |
| tier: VIP            |        |   &assignee=김세무    |
| search: "한빛"       |        |   &dueBefore=2026-.. |
|                      |        |   &tier=VIP          |
+----------------------+        |   &search=한빛       |
                                +----------------------+
```

**왜 이 방식인가 (vs POST body로 필터 전달):**
- GET + 쿼리 파라미터: 브라우저에서 직접 URL로 다운로드 가능 (`window.location.href = url`), 별도 fetch 불필요
- POST body: 더 복잡한 필터 표현 가능하지만, 브라우저 기본 다운로드 메커니즘과 호환 안 됨 -> fetch -> blob -> download 코드 필요
- 우리 필터는 단순(status, assignee, dueDate, tier, search)이므로 **쿼리 파라미터로 충분**, POST의 추가 복잡도는 오버헤드

**서버 측 필터 -> SQL 변환 (QueryDSL):**

```java
@GetMapping("/export")
public ResponseEntity<StreamingResponseBody> export(
        @ModelAttribute ExportFilterRequest filter) {
    BooleanBuilder predicate = filterToPredicateConverter.convert(filter);

    StreamingResponseBody body = outputStream -> {
        try (Stream<WorkItem> stream = repository.streamByPredicate(predicate)) {
            CsvWriter writer = new CsvWriter(outputStream);
            stream.forEach(writer::writeRow);
        }
    };
    return ResponseEntity.ok()
        .header(HttpHeaders.CONTENT_TYPE, "text/csv")
        .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=workitems.csv")
        .body(body);
}
```

**FilterToPredicateConverter**: 프론트 필터 조건 -> QueryDSL Predicate 변환 유틸. 클라이언트 사이드 필터 로직과 서버 사이드 SQL 로직의 **일관성을 보장**하는 핵심 컴포넌트.

**동시 Export 제한:**
- `Semaphore(3)`으로 동시 Export 최대 3건 제한
- 초과 시 429 Too Many Requests + "잠시 후 다시 시도해주세요"

## 2.7 서버 페이징 전략

서버 측 API는 **Keyset Pagination (Cursor-based)** 을 기본으로 제공한다.

| 방식 | 10만 건 성능 | 사용처 |
|------|-------------|--------|
| Keyset (WHERE id > :lastId) | 일정한 성능 (O(1)) | Index 스트리밍, Delta Sync |
| OFFSET + 총 건수 캐싱 | 합리적 타협 | 필터 변경 시 |

## 2.8 DB 선택: H2 (개발/제출) + PostgreSQL 호환 설계

**H2를 제출 DB로 사용**하되, PostgreSQL 호환 쿼리를 작성한다.

| 기준 | 판단 |
|------|------|
| Notice 요구사항 | "H2 권장" - 평가자가 `java -jar`로 즉시 실행 가능 |
| 개발 편의성 | H2 in-memory/file 모드로 별도 DB 설치 불요 |
| 확장 로드맵 | PostgreSQL 호환 쿼리로 작성, profile 분리로 전환 용이 |

**RDB를 선택한 이유 (vs MongoDB):**

| 기준 | RDB | MongoDB |
|------|-----|---------|
| Client -> WorkItem 관계 | JOIN으로 자연스러움 | 임베딩 or $lookup 필요 |
| Optimistic Lock | @Version 네이티브 | 다중 문서 트랜잭션 덜 성숙 |
| 필드 단위 Audit | ChangeLog 테이블 + 인덱스 | 커스텀 구현량 많음 |
| 복합 필터/정렬 | SQL + QueryDSL 타입 안전 | SQL만큼 성숙하지 않음 |
| 스키마 검증 | DB 레벨 NOT NULL/CHECK/UNIQUE | 앱 레벨에서만 |
| 200k 행 규모 | 아무런 문제 없음 | MongoDB 장점(샤딩) 미발휘 규모 |

**DB 확장 로드맵:**
```
현재:     H2 (개발/제출, java -jar로 즉시 실행)
Stage 1:  PostgreSQL 단일 인스턴스 (수백만 행)
Stage 2:  Read Replica + Connection Pooling (수천만 행)
Stage 3:  ChangeLog 테이블 월별 파티셔닝 + Citus 분산 PostgreSQL (수억 행)
```

## 2.9 Cloud & PaaS 확장 전략 (README에 상세 기술)

> Notice 요구: "Azure Functions, Service Bus, Container Apps 등을 기반으로 시스템을 어떻게 전략적으로 확장하고 고도화할 것인지"

현재 시스템은 단일 Spring Boot 서버 + H2로 동작하지만, Hexagonal Architecture 덕분에 **어댑터만 교체하면** 클라우드 네이티브로 전환 가능하다.

#### 왜 이 전략인가 (오버헤드 분석)

단일 서버로 충분한 시점에 마이크로서비스로 쪼개는 것은 **운영 오버헤드만 증가**시킨다. 따라서 **병목이 발생하는 지점만 선택적으로 분리**하는 점진적 확장이 핵심이다.

```
현재 (모놀리스)                      확장 (선택적 분리)
+---------------+                   +---------------+
|  Spring Boot  |                   |  Container App | <- 웹 서버 (수평 확장)
|               |                   |  (Stateless)   |
|  - Web API    |                   +------+--------+
|  - Bulk Import|   병목 발생 시            |
|  - CSV Export |  ---------->     +-------v--------+
|  - Audit Log  |                   |  Service Bus   | <- 비동기 메시지 큐
|               |                   +--+----------+-+
+-------+-------+                     |          |
        |                       +-----v---+  +--v---------+
     +--v--+                    | Function |  | Function   |
     | H2  |                    | Bulk     |  | Export     |
     +-----+                   | Import   |  | CSV        |
                                +-----+---+  +--+---------+
                                      |         |
                                  +---v---------v--+
                                  |  PostgreSQL     |
                                  |  + Read Replica |
                                  +----------------+
```

#### 컴포넌트별 PaaS 매핑

| 현재 컴포넌트 | 병목 시나리오 | PaaS 전환 | 왜 이 선택인가 |
|-------------|------------|----------|-------------|
| **Spring Boot 전체** | 동시 접속 100+ | **Azure Container Apps** | VM보다 시작 시간 빠름(~2초), 0->N 오토스케일링 |
| **Bulk Import** | 5만 건+ 등록 시 메인 서버 부하 | **Azure Functions** (Queue Trigger) | 이벤트 드리븐으로 메인 서버와 완전 분리. 0원 대기(Consumption Plan) |
| **CSV Export** | 10만 건 Export 동시 3건 | **Azure Functions** (HTTP Trigger) + **Blob Storage** | Export를 백그라운드로 전환 |
| **Delta Sync / 실시간** | 30초 폴링 -> 실시간 전환 | **Azure Service Bus** + **SignalR** | DB 폴링 대신 이벤트 기반 푸시 |
| **ChangeLog 쓰기** | 초당 수백 건 Audit 쓰기 | **Service Bus Queue** + **Functions** | 메인 트랜잭션과 물리적 분리. 쓰기 버스트 흡수 |
| **DB** | 수천만 행 + 읽기 집중 | **Azure Database for PostgreSQL** Flexible Server | Read Replica 자동 관리, 자동 백업 |
| **프론트엔드** | 정적 자산 전 세계 배포 | **Azure Static Web Apps** 또는 CDN | Vite 빌드 결과물을 CDN 배포 |
| **모니터링** | 성능 병목 추적 | **Application Insights** | 분산 트레이싱 |

#### 왜 Azure 기반인가 (vs AWS vs GCP)

Notice가 **Azure를 예시로 명시**했고, 설계 자체는 클라우드 불가지론(Cloud Agnostic)이다:

| Azure | AWS 대응 | 왜 교체 가능한가 |
|-------|---------|----------------|
| Container Apps | ECS Fargate | 컨테이너 이미지만 빌드하면 어디든 배포 |
| Functions | Lambda | Spring Cloud Function이 두 플랫폼 모두 지원 |
| Service Bus | SQS/SNS | Hexagonal의 `EventPublisher` 포트 -> 어댑터만 교체 |
| Blob Storage | S3 | Export 어댑터만 교체 |
| PostgreSQL Flexible | RDS PostgreSQL | JDBC URL만 변경 |

**핵심: Hexagonal Architecture의 진가가 여기서 드러난다.** 도메인 코드는 한 줄도 안 바꾸고, Driven Adapter만 교체하면 로컬 H2 -> Azure PaaS -> AWS 전환이 가능하다.

#### 확장 시나리오 타임라인

```
Phase 0 (현재): 단일 Spring Boot + H2
  - 세무사 1~5명, 수만 건
  - java -jar로 실행, 배포 오버헤드 0

Phase 1 (사용자 10~50명):
  - Container Apps 1인스턴스 + PostgreSQL
  - 오버헤드: 컨테이너 빌드 파이프라인 추가 (~반나절)

Phase 2 (사용자 50~200명, 데이터 100만+):
  - Container Apps 2~4인스턴스 오토스케일
  - Bulk Import -> Functions로 분리
  - CSV Export -> Functions + Blob으로 분리
  - 오버헤드: Function 2개 배포 + Blob 설정 (~1일)

Phase 3 (사용자 200+, 데이터 1000만+):
  - Service Bus 도입 -> 실시간 Delta Sync
  - ChangeLog 쓰기 -> 큐 기반 비동기
  - PostgreSQL Read Replica + 파티셔닝
  - 오버헤드: 메시지 큐 인프라 + SignalR (~3일)
```

**각 Phase에서 변경되는 코드량:**
- Phase 1: `application.yml` DB 연결 정보 + Dockerfile 추가
- Phase 2: `BulkImportAdapter`, `ExportAdapter` 2개 클래스 교체
- Phase 3: `EventPublisherAdapter` 1개 클래스 교체 + SignalR 클라이언트 추가

이것이 Hexagonal Architecture를 선택한 **실질적인 이유**이다.
