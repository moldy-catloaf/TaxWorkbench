# Plan-01: 도메인 전문가 분석 (Domain Expert)

> Tax Workbench Implementation Plan v4.1 - Section 1
> 전체 인덱스: [Plan.md](Plan.md)

## 1.1 핵심 도메인 이해

세무사 1명이 3월 법인세 신고 기간에 50~200개 고객사를 동시 관리하는 **극한의 멀티태스킹** 환경이다. 이 도메인의 본질은 다음과 같다:

- **시간 압박**: 법정 기한이 있는 업무이므로, 마감일(dueDate) 기반 우선순위가 생명
- **고객사별 차등 규칙**: tier(BASIC/PREMIUM/VIP)와 type(INDIVIDUAL/CORPORATE)의 조합에 따라 비즈니스 로직이 분기
- **데이터 정합성**: 한 Client의 상태 변경(ACTIVE -> INACTIVE)이 소속 WorkItem 전체에 파급 효과를 줌
- **이력 추적 필수**: 세무 업무 특성상 "언제, 누가, 무엇을 변경했는가"가 법적 근거가 될 수 있음

## 1.2 도메인 비즈니스 규칙

| 규칙 | 설명 |
|------|------|
| VIP 전담 관리 | VIP Client의 WorkItem은 반드시 assignee가 지정되어야 하며, 상태 변경 시 알림 대상 |
| CORPORATE 추가 검증 | 법인 고객은 bizNo(사업자등록번호) 형식 검증 필수 (###-##-#####) |
| INACTIVE 고객 제한 | INACTIVE 상태의 Client에는 새 WorkItem 생성 불가 |
| 마감일 자동 규칙 | FILING 타입 WorkItem은 법정 신고기한을 기본 dueDate로 자동 설정 (세목별 매핑표 참조) |
| 상태 변경 | WorkItem 상태(TODO, IN_PROGRESS, DONE, HOLD)는 자유롭게 변경 가능 (전이 제한 없음) |

**마감일 자동 규칙 - 세목별 법정 신고기한 매핑:**

| 세목 (taxType) | 법정 신고기한 | 비고 |
|---------------|-------------|------|
| 법인세 | 사업연도 종료 후 3개월 (일반적으로 3/31) | 12월 결산 법인 기준 |
| 소득세 | 5/31 | 종합소득세 |
| 부가가치세 | 1/25, 4/25, 7/25, 10/25 | 분기별 |
| 원천세 | 매월 10일 | 월별 신고 |

구현: `DueDatePolicy` 도메인 서비스에서 `taxType` + `taxYear` 기반으로 자동 산정. 시드 데이터 또는 설정 파일로 관리하여 법정 기한 변경 시 코드 수정 불필요.
| Tier 승격 연동 | Client tier 변경 시, 해당 Client 소속 IN_PROGRESS WorkItem의 우선순위 재계산 |

### 1.2.1 도메인 파급 효과: 엣지 케이스 상세 처리 방침

Notice가 요구하는 "한 도메인의 변화가 다른 도메인에 미치는 파급 효과를 무결하게 처리"를 위해, 모든 엣지 케이스의 처리 방침을 명시한다.

**Client 상태 변경 시 (ACTIVE -> INACTIVE):**

| 기존 WorkItem 상태 | 처리 | 근거 |
|-------------------|------|------|
| TODO | **자동 HOLD 전환** + 사유 "고객사 비활성화" 자동 기록 | 시작 안 한 업무는 보류가 안전 |
| IN_PROGRESS | **HOLD 전환 불가 - 경고 후 사용자 확인 요구** | 진행 중 업무를 자동 중단하면 데이터 손실 위험. "진행 중 업무 2건이 있습니다. 계속하시겠습니까?" 확인 다이얼로그 |
| DONE | 변경 없음 | 이미 완료된 업무에 영향 없음 |
| HOLD | 변경 없음 (이미 보류) | 중복 처리 불필요 |

**왜 자동 전환 vs 사용자 확인을 나눴는가:**
- TODO -> HOLD은 **되돌릴 수 있고** 데이터 손실이 없다 (자동 안전)
- IN_PROGRESS -> HOLD은 **진행 중 작업 맥락이 끊기므로** 사용자 판단이 필수
- 전부 자동 전환하면 편하지만, 세무사가 "내가 작업 중인데 왜 갑자기 보류야?"라는 상황 발생 -> 오버헤드보다 안전이 중요

**Client Tier 변경 시 (예: BASIC -> VIP):**

| 기존 WorkItem 상태 | 처리 | 근거 |
|-------------------|------|------|
| TODO/IN_PROGRESS, assignee 없음 | **경고 칩 생성**: "VIP 미배정 업무" | VIP는 assignee 필수 규칙. 하지만 **자동 배정은 불가** (누구에게?) -> 경고로 사용자에게 위임 |
| TODO/IN_PROGRESS, assignee 있음 | **우선순위 재계산**: NORMAL -> HIGH로 자동 승격 | tier 기반 자동 산정 규칙 적용 |
| DONE | 변경 없음 | 완료된 업무의 우선순위 변경은 의미 없음 |

**왜 자동 배정하지 않는가:**
- 담당자 배정은 **업무량 균형, 전문 분야, 고객 관계** 등 시스템이 판단할 수 없는 요소가 개입
- TaxDome/Karbon도 자동 배정 없이 경고만 표시
- 자동 배정 엔진을 만들면 오버헤드 높고, 잘못 배정되면 더 위험

**Client 삭제 시 (Soft Delete):**

| 조건 | 처리 | 근거 |
|------|------|------|
| 소속 WorkItem 0건 | 즉시 soft delete 허용 | 영향 범위 없음 |
| 소속 WorkItem 중 TODO/IN_PROGRESS 존재 | **삭제 거부** + "활성 업무 N건이 있습니다. 먼저 완료하거나 INACTIVE로 전환하세요." | 데이터 정합성 보호. INACTIVE 전환 -> 파급 효과 처리 -> 삭제 순서가 안전 |
| 소속 WorkItem 전부 DONE/HOLD | soft delete 허용, HOLD 건은 사유에 "고객사 삭제" 자동 추가 | 완료/보류 건만 있으면 안전 |

**왜 삭제와 INACTIVE를 분리하는가:**
- INACTIVE는 "일시적 비활성" -> 복구 가능, TODO->HOLD 자동 전환이 적절
- 삭제는 "영구 제거" -> 진행 중 업무가 있으면 먼저 정리해야 함. 자동 HOLD 전환 후 삭제보다는 사용자가 명시적으로 INACTIVE 전환 후 삭제하는 2단계가 안전
- API 에러 응답: `409 Conflict + { activeWorkItemCount: N }` -> 프론트에서 안내 메시지 표시

**Client Tier 변경 시 (VIP -> BASIC):**

| 기존 WorkItem 상태 | 처리 | 근거 |
|-------------------|------|------|
| TODO/IN_PROGRESS | **우선순위 재계산**: HIGH -> NORMAL로 하향. assignee 필수 규칙 해제 | VIP 규칙이 더 이상 적용되지 않음 |
| DONE | 변경 없음 | |

**구현 방식: Domain Event Cascade**

```java
// Client Aggregate 내부
public void changeStatus(ClientStatus newStatus) {
    ClientStatus old = this.status;
    this.status = newStatus;
    if (old == ClientStatus.ACTIVE && newStatus == ClientStatus.INACTIVE) {
        registerEvent(new ClientDeactivated(this.id));
    }
}

public void changeTier(ClientTier newTier) {
    ClientTier old = this.tier;
    this.tier = newTier;
    registerEvent(new ClientTierChanged(this.id, old, newTier));
}

// Application Layer - 이벤트 핸들러
@TransactionalEventListener(phase = AFTER_COMMIT)
public void onClientDeactivated(ClientDeactivated event) {
    List<WorkItem> todoItems = workItemRepo.findByClientIdAndStatus(event.clientId(), TODO);
    todoItems.forEach(item -> item.holdBySystemReason("고객사 비활성화"));
    // IN_PROGRESS 건은 자동 전환하지 않음 -> 프론트에서 확인 다이얼로그 처리
}

@TransactionalEventListener(phase = AFTER_COMMIT)
public void onClientTierChanged(ClientTierChanged event) {
    List<WorkItem> activeItems = workItemRepo.findByClientIdAndStatusIn(
        event.clientId(), List.of(TODO, IN_PROGRESS));
    activeItems.forEach(item -> item.recalculatePriority(event.newTier()));
}
```

**왜 AFTER_COMMIT인가 (vs BEFORE_COMMIT):**
- BEFORE_COMMIT이면 Client 변경 + WorkItem 변경이 하나의 트랜잭션 -> Client 변경 실패 시 WorkItem도 롤백 (깔끔)
- 하지만 WorkItem이 수십~수백 개일 수 있어 **트랜잭션이 길어지면 DB 커넥션 점유 시간 증가**
- AFTER_COMMIT으로 분리하면 Client 변경은 즉시 커밋, WorkItem 파급은 비동기 -> **응답 시간 예측 가능**
- 만약 파급 처리 중 실패하면? -> **3단계 복구 메커니즘** 적용:
  1. **즉시 재시도**: `@Retryable(maxAttempts = 3, backoff = @Backoff(delay = 500))` -> 일시적 DB 오류 대응
  2. **Dead Letter 기록**: 재시도 3회 실패 시 `domain_event_dead_letter` 테이블에 이벤트 저장 (이벤트 타입, 페이로드, 실패 사유, 시각)
  3. **경고 칩 + 수동 처리**: 프론트엔드에서 "파급 미완료" 경고 칩 표시 -> 관리자가 수동 재실행 가능
- **왜 3단계인가**: AFTER_COMMIT은 메인 트랜잭션 밖이므로, 파급 이벤트 실패 시 ChangeLog 기록조차 실패할 수 있다. Dead Letter 테이블이 최후의 안전망 역할
- **오버헤드 트레이드오프**: 즉시 일관성(Immediate Consistency) 포기 -> 최종 일관성(Eventual Consistency) 수용. 세무 업무에서 수 초의 지연은 허용 가능

## 1.3 추가 엔티티/필드 제안

**Client 추가 필드:**
- `ceoName`: 대표자명 (세무 신고 시 필수)
- `contactEmail` / `contactPhone`: 담당자 연락처
- `contractStartDate`: 계약 시작일
- `notes`: 특이사항 메모

**WorkItem 추가 필드:**
- `priority`: URGENT, HIGH, NORMAL, LOW (tier 기반 자동 산정 + 수동 오버라이드)
- `taxYear`: 귀속 연도 (2025, 2026 등)
- `taxType`: 세목 (법인세, 소득세, 부가가치세 등) - type과 별도로 세부 분류
- `completedAt`: 완료 시점 기록
- `version`: Optimistic Locking용 버전 필드
- `statusChangedAt`: 현재 상태 진입 시점 (체류일수 계산용)

### 1.3.1 데이터 모델 설계 결정

**tags (Array of strings) -> JSON 컬럼으로 저장**

| 방식 | 장점 | 단점 | 선택 |
|------|------|------|------|
| 별도 테이블 (work_item_tag) | 정규화, 태그별 검색 인덱스 | JOIN 필수, 쿼리 복잡도 증가, Index 스트리밍 시 N+1 위험 | X |
| JSON 컬럼 (`tags TEXT`) | 단일 SELECT로 완결, Index 스트리밍에 최적 | 태그별 검색 시 LIKE 필요 | **O** |
| PostgreSQL ARRAY 타입 | 네이티브 배열, GIN 인덱스 | H2에서 지원 제한 | X (H2 호환 불가) |

**왜 JSON 컬럼인가:**
- Preloaded Index에서 10만 건을 한번에 스트리밍할 때, tags를 가져오기 위해 JOIN하면 행이 폭발한다 (WorkItem 1개에 tag 3개 -> 3행)
- 우리 시스템에서 tags는 **필터/표시용**이지 "tag별 통계"를 구하지 않는다
- 클라이언트 사이드 필터에서 `item.tags.includes("VIP")`로 검색하므로 DB 인덱스 불필요
- 저장: `["VIP", "3월마감", "법인세"]` -> JSON string으로 저장, 읽을 때 `JSON.parse()`

```java
// JPA Entity
@Column(columnDefinition = "TEXT")
private String tags; // JSON string: '["VIP","3월마감"]'

// Domain Entity
private List<String> tags; // 순수 Java 리스트

// Mapper에서 변환
public static List<String> toTags(String json) {
    return json == null ? List.of() : objectMapper.readValue(json, LIST_TYPE);
}
```

**clientName 비정규화 전략:**

Notice의 WorkItem 모델에 `clientName`이 **직접 포함**되어 있다. 이것은 의도적 비정규화인가?

| 방식 | 선택 이유 |
|------|----------|
| **clientName을 WorkItem에 복제 (비정규화)** | Notice 데이터 모델을 존중. Index 스트리밍 시 Client JOIN 불필요 (10만 행 x JOIN = 성능 저하). Client.name 변경 시 WorkItem.clientName도 갱신 필요 -> Domain Event로 처리 |

**비정규화 일관성 보장:**
```java
@TransactionalEventListener(phase = AFTER_COMMIT)
public void onClientNameChanged(ClientNameChanged event) {
    // Client 이름 변경 시 -> 소속 WorkItem의 clientName도 일괄 갱신
    workItemRepository.updateClientNameByClientId(event.clientId(), event.newName());
}
```

이것은 Challenge 6("한 도메인의 변화가 다른 도메인에 미치는 파급 효과")의 또 다른 사례이다. 비정규화의 대가로 **갱신 파급 이벤트**가 필요하지만, Index 스트리밍에서 JOIN을 제거하는 성능 이득이 훨씬 크다.

**신규 엔티티 - FieldChangeLog (변경 이력):**
- `id`: PK
- `workItemId`: 대상 WorkItem FK
- `fieldName`: 변경된 필드명
- `oldValue`: 이전 값 (JSON string)
- `newValue`: 이후 값 (JSON string)
- `changedBy`: 변경자
- `changedAt`: 변경 시각
- `changeReason`: 변경 사유 (선택)

## 1.4 이력 추적 UI 방향 (Airtable Activity Feed 채택)

벤치마킹 결과, **Airtable의 Activity Feed 패턴**이 가장 적합하다:
- 우측 서랍(Side Drawer)에 타임라인 형태로 변경 이력 표시
- Spacebar 또는 행 클릭으로 서랍 열기 (Airtable과 동일)
- 필드별 이전/이후 값을 색상으로 구분 (Git diff 스타일)
- "더 보기" 버튼으로 과거 이력 점진적 로딩
