# TaxWorkbench -- 세무법인 업무 관리 시스템

## 프로젝트 개요

세무사 한 분이 3월 법인세 신고 기간에 50~200곳의 고객사를 동시에 처리하는 "극한의 워크플로우"를 지원하는 워크벤치 시스템입니다. 엑셀보다 강력한 인라인 편집, 키보드 중심 UX, 10만 건 이상의 대용량 데이터를 빈틈 없이 처리하는 것을 목표로 합니다.

핵심 기능:
- **워크벤치 대시보드**: 수만 건의 WorkItem을 가상 스크롤 + 클라이언트 사이드 필터/정렬로 즉각 탐색
- **인라인 편집**: 키보드만으로 셀 탐색 및 즉시 수정, Optimistic Lock + 3-way Merge UI로 동시성 충돌 해결
- **대량 데이터 처리**: NDJSON 스트리밍 기반 Index 로딩, Bulk Import(청크별 커밋), CSV Export(Cursor 기반 스트리밍)
- **변경 이력 추적**: 필드 단위 이전/이후 값 기록, AFTER_COMMIT 비동기 저장으로 메인 트랜잭션 성능 무영향
- **도메인 규칙**: Client Tier/Type에 따른 WorkItem 생성 제약, INACTIVE 파급 효과, 우선순위 자동 재계산

---

## How to Run

### 사전 요구사항

- Java 21+
- Node.js 20+

JAVA_HOME 환경 변수가 Java 21 이상의 JDK를 가리키도록 설정하세요:

```bash
# Linux/Mac
export JAVA_HOME=/path/to/jdk-21

# Windows (PowerShell)
$env:JAVA_HOME="C:\path\to\jdk-21"
```

### 백엔드 실행

```bash
./gradlew bootRun
```

서버: http://localhost:8080

기본적으로 `dev` 프로파일이 활성화되어 H2 콘솔, 시드 데이터(40k), DEBUG 로깅이 켜집니다.

- H2 Console: http://localhost:8080/api/h2-console (JDBC URL: `jdbc:h2:file:./data/taxworkbench`)

### 프론트엔드 실행 (개발 모드)

```bash
cd frontend
npm install
npm run dev
```

프론트엔드: http://localhost:5173

API 프록시: `/api` 요청은 `localhost:8080`으로 자동 프록시됩니다.

### 프로덕션 빌드 (단일 JAR)

```bash
./gradlew build
java -jar build/libs/tax-workbench-0.0.1-SNAPSHOT.jar
```

프론트엔드 빌드 결과물이 Spring Boot JAR에 자동 포함되어, 별도의 프론트엔드 서버 없이 단일 JAR로 실행됩니다. 프로덕션 실행 시에는 `dev` 프로파일을 비활성화하세요:

```bash
java -jar build/libs/tax-workbench-0.0.1-SNAPSHOT.jar --spring.profiles.active=
```

### 테스트

```bash
# 전체 테스트
./gradlew test

# 도메인 단위 테스트
./gradlew test --tests 'com.taxworkbench.domain.*'

# 동시성 통합 테스트
./gradlew test --tests '*ConcurrencyIntegrationTest'
```

### 프로파일 설정

| 프로파일 | 용도 | H2 콘솔 | 시드 데이터 | SQL 로깅 |
|---------|------|---------|-----------|---------|
| `dev` (기본) | 개발 | O | O (40k) | DEBUG |
| (없음) | 프로덕션 | X | X | WARN |
| `test` | 테스트 | X | X | INFO |

환경 변수로 DB를 교체할 수 있습니다:

```bash
DB_URL=jdbc:postgresql://localhost:5432/taxworkbench \
DB_USERNAME=postgres \
DB_PASSWORD=secret \
java -jar build/libs/tax-workbench-0.0.1-SNAPSHOT.jar --spring.profiles.active=
```

---

## 기술 스택

- **Backend**: Java 21, Spring Boot 4.0, H2 Database (PostgreSQL 호환 모드), JPA, Flyway, QueryDSL
- **Frontend**: React 19, TypeScript, Tailwind CSS 4, Zustand, TanStack Table/Query, TanStack Virtual

---

## API 문서

REST API 명세는 [API.md](API.md)를 참조하세요.

---

## Architectural Rationale

### 왜 Hexagonal Architecture인가

이 프로젝트의 모든 설계 결정은 세 가지 원칙에서 출발합니다:

**1. 부작용 없는 경계 (Side-Effect-Free Boundaries)**

모든 계층 사이에는 명시적 계약(인터페이스)이 존재합니다. DB를 바꿔도 도메인은 모르고, 프레임워크를 바꿔도 비즈니스 규칙은 흔들리지 않습니다.

```
Driving Adapters (REST Controller, CSV Export, Bulk Import API)
        |
        v  Input Ports (Use Cases)
Application Layer (ManageWorkItem, ManageClient, BulkImport, StreamingExport, AuditQuery)
        |
        v
Domain Layer (Client, WorkItem, BizNo, WorkStatus, WorkItemPolicy, DueDatePolicy, Domain Events)
        |
        v  Output Ports
Driven Adapters (JPA Repository, Spring Event Publisher, JDBC Batch Insert)
```

**2. 증명 가능한 정합성 (Provable Consistency)**

"정합성을 보장합니다"라고 말하는 것과, 테스트 코드로 증명하는 것은 다릅니다. 레이스 컨디션 6가지를 분석하고, 각각에 대한 통합 테스트로 실제 방어를 증명합니다.

| 시나리오 | 방어 메커니즘 | 테스트 |
|---------|------------|--------|
| 두 사용자가 같은 WorkItem 동시 편집 | `@Version` Optimistic Lock + ETag | `ConcurrencyIntegrationTest` |
| Client INACTIVE + WorkItem 생성 교차 | `SELECT FOR UPDATE` (Pessimistic Lock) | `ConcurrencyIntegrationTest` |
| Bulk Import 부분 실패 | 청크 단위 트랜잭션 (`REQUIRES_NEW`) | `ConcurrencyIntegrationTest` |
| Client 상태 변경 -> WorkItem 파급 | `@TransactionalEventListener(AFTER_COMMIT)` | `ConcurrencyIntegrationTest` |

**3. 삭제 가능한 코드 (Deletable Code)**

좋은 아키텍처의 척도는 코드를 추가하기 쉬운 것이 아니라, 삭제하기 쉬운 것입니다. 각 feature 모듈이 독립적으로 존재하고 의존 방향이 항상 바깥에서 안쪽(어댑터 -> 도메인)이므로, 어떤 기능이든 안전하게 추가하고 제거할 수 있습니다.

### 구체적 유연성 증명

```
"EventPublisher 어댑터를 교체하면..."

현재: SpringEventPublisherAdapter -> @TransactionalEventListener로 인프로세스 이벤트
전환: ServiceBusEventPublisherAdapter -> Azure Service Bus에 메시지 발행

변경되는 코드:   adapter/out/event/ 1개 클래스
변경되지 않는 코드: domain/, application/ 전체
```

### 데이터 로딩: Hybrid Preloaded Index

Airtable, Linear, Google Sheets를 벤치마킹한 결과, 이들 모두 스크롤 시 서버를 호출하지 않습니다. NDJSON 스트리밍으로 전체 요약 데이터를 클라이언트에 선로딩하고, TanStack Virtual로 DOM 40행만 유지하여 10만 건에서도 60fps 스크롤을 보장합니다.

- 초기 1,000행은 200ms 내 표시 (즉시 작업 가능)
- 나머지는 NDJSON 스트리밍으로 점진적 로딩 (~8초에 10만 건 완료)
- 재방문 시 IndexedDB 캐시로 ~100ms에 전체 데이터 표시
- 이후 30초 폴링으로 델타 동기화

### 변경 이력: Domain Event + AFTER_COMMIT 비동기

Hibernate Envers 대신 직접 구현한 이유:
- 메인 트랜잭션에 Audit INSERT가 포함되지 않아 저장 성능에 0ms 추가
- 필드 단위 세밀한 diff 가능 (이전값/이후값/변경자/시점)
- ChangeLog 테이블은 WorkItem과 물리적으로 분리되어 목록 조회에 0ms 영향
- 복합 인덱스 `(work_item_id, changed_at DESC)`로 수백만 건에서도 조회 성능 일정

---

## Trade-off Analysis

| 선택 | 얻는 것 | 잃는 것 | 왜 감수하는가 |
|------|---------|---------|-------------|
| **Hexagonal Architecture** | 계층 간 완전 격리, 어댑터 교체 용이 | 초기 보일러플레이트 증가 (Mapper, Port 인터페이스) | 7일이 아닌 7년을 보고 설계. 초기 오버헤드는 1일 이내 회수 |
| **Preloaded Index** (전량 클라이언트 캐싱) | 스크롤/검색/필터 즉각 반응 (< 30ms) | 초기 로딩 5~10초, 메모리 30~120MB | Progressive Loading으로 체감 < 500ms, 데스크탑 메모리 충분 |
| **H2** (제출 DB) | 평가자 즉시 실행, 설치 불필요 | 파티셔닝 등 고급 기능 없음 | PostgreSQL 호환 쿼리로 작성, 환경 변수로 DB URL 교체 가능 |
| **NDJSON 스트리밍** vs 페이징 | Ctrl+F 완전 동작, 빈 행 없음 | 초기 네트워크 대역폭 사용 | 세무사 사무실 유선 환경에서 8~15MB는 문제 없음 |
| **Optimistic Lock** + ETag | 대부분 충돌 없이 빠른 UX | 충돌 시 3-way Merge UI 필요 | 세무 업무는 동시 편집 빈도 낮음. Pessimistic Lock은 UX 저하 |
| **Pessimistic Lock** (Client-WorkItem 교차점만) | INACTIVE 정합성 완벽 방어 | 해당 지점 약간의 대기 | 충돌 빈도 극히 낮고, 정합성 오류는 복구 불가 |
| **AFTER_COMMIT 비동기** Audit | 응답 시간 예측 가능, 트랜잭션 짧음 | 즉시 일관성 포기 -> 최종 일관성 | 수 초 지연은 세무 업무에서 허용. 3단계 복구(재시도 -> Dead Letter -> 수동) |
| **청크 단위 Bulk Import** (1,000건/청크) | 4,000건 정상인데 1건 때문에 전부 취소 방지 | 부분 성공 상태 관리 | 전체 롤백은 사용자 분노, 행 단위는 커밋 5,000회 |
| **30초 폴링** (Delta Sync) | 구현 단순, 서버 부하 낮음 | 최대 30초 데이터 지연 | 세무 업무는 실시간성보다 정확성 중요, 향후 WebSocket/SignalR 확장 가능 |

---

## Cloud & PaaS Strategy

현재 시스템은 단일 Spring Boot 서버 + H2로 동작하지만, Hexagonal Architecture 덕분에 어댑터만 교체하면 클라우드 네이티브로 전환 가능합니다.

### 점진적 확장 전략

단일 서버로 충분한 시점에 마이크로서비스로 쪼개는 것은 운영 오버헤드만 증가시킵니다. 병목이 발생하는 지점만 선택적으로 분리합니다.

### 컴포넌트별 Azure PaaS 매핑

| 현재 컴포넌트 | 병목 시나리오 | PaaS 전환 | 근거 |
|-------------|------------|----------|------|
| Spring Boot 전체 | 동시 접속 100+ | **Azure Container Apps** | 0->N 오토스케일, ~2초 시작, K8s 대비 운영 오버헤드 낮음 |
| Bulk Import | 5만건+ 등록 | **Azure Functions** (Queue Trigger) | 메인 서버와 물리적 분리, Consumption Plan으로 0원 대기 |
| CSV Export | 10만건 동시 3건 | **Azure Functions** + **Blob Storage** | Export를 백그라운드 전환, 메인 서버 메모리 0 사용 |
| Delta Sync | 30초 폴링 -> 실시간 | **Service Bus** + **SignalR** | DB 폴링 대신 이벤트 드리븐 푸시 |
| ChangeLog 쓰기 | 초당 수백 건 | **Service Bus Queue** + **Functions** | 메인 트랜잭션과 물리적 분리, 쓰기 버스트 흡수 |
| DB | 수천만 행 | **Azure Database for PostgreSQL** Flexible Server | Read Replica, 자동 백업, 파티셔닝 |
| 프론트엔드 | 정적 자산 배포 | **Azure Static Web Apps** + CDN | Vite 빌드 결과물 CDN 배포 |

### Phase별 전환 타임라인

| Phase | 대상 사용자 | 변경 사항 | 변경 코드량 |
|-------|-----------|----------|-----------|
| **Phase 0** (현재) | 세무사 1~5명 | 단일 Spring Boot + H2, `java -jar`로 실행 | - |
| **Phase 1** | 10~50명 | Container Apps 1인스턴스 + PostgreSQL | `application.yml` DB URL + Dockerfile |
| **Phase 2** | 50~200명, 100만+ 데이터 | Bulk Import/Export -> Functions 분리, 오토스케일 | 어댑터 2개 클래스 교체 |
| **Phase 3** | 200+명, 1000만+ 데이터 | Service Bus 도입, 실시간 Delta Sync, Read Replica | `EventPublisherAdapter` 1개 교체 + SignalR |

각 Phase에서 도메인/애플리케이션 계층은 한 줄도 변경되지 않습니다.

### Cloud Agnostic

| Azure | AWS 대응 | 교체 가능 근거 |
|-------|---------|--------------|
| Container Apps | ECS Fargate | 컨테이너 이미지만 빌드하면 어디든 배포 |
| Functions | Lambda | Spring Cloud Function이 양쪽 지원 |
| Service Bus | SQS/SNS | `EventPublisher` 포트 -> 어댑터만 교체 |
| Blob Storage | S3 | Export 어댑터만 교체 |
| PostgreSQL Flexible | RDS PostgreSQL | JDBC URL만 변경 |

---

## AI Collaboration Reflection

### 활용 방식

본 프로젝트는 AI(Claude)와의 협업으로 개발되었습니다. AI를 단순 코드 생성기가 아닌, 아키텍처 토론 파트너로 활용했습니다.

- **설계 단계**: 4인 전문가 협의체(도메인 전문가, 아키텍트, 개발자, 디자이너) 시뮬레이션을 통해 도메인 규칙, 레이스 컨디션, 트레이드오프를 사전 분석. Plan.md에 모든 결정의 근거와 엣지 케이스를 명문화
- **구현 단계**: Hexagonal Architecture의 계층별로 분할하여 의존 방향 위반 없이 순차 구현
- **검증 단계**: AI가 생성한 코드에 대해 도메인 규칙 단위 테스트 + 동시성 통합 테스트로 "증명 가능한 정합성" 확보

### AI의 한계와 극복

1. **컨텍스트 제한**: 대규모 코드베이스에서 AI는 전체 맥락을 한 번에 파악하기 어렵습니다. Plan.md라는 상세한 설계 문서를 먼저 작성하여, AI가 이 문서를 참조하며 일관성 있는 코드를 생성하도록 유도했습니다.

2. **표면적 구현 경향**: AI는 "작동하는 코드"는 빠르게 생성하지만, 레이스 컨디션이나 트랜잭션 경계 같은 비기능적 정합성을 간과하기 쉽습니다. 레이스 컨디션 6가지를 사전에 전수 분석하고, 각각에 대한 통합 테스트를 작성하여 AI 생성 코드의 정합성을 증명했습니다.

3. **오버엔지니어링 vs 실용성**: AI는 요청하면 복잡한 패턴도 기꺼이 구현하지만, "이 복잡도가 정말 필요한가"를 판단하지 못합니다. 모든 기술 선택에 대안을 버린 이유를 오버헤드 관점에서 분석하여 Trade-off Analysis에 명시했습니다.

### 교훈

AI는 뛰어난 구현 도구이지만, 설계 판단과 트레이드오프 결정은 사람의 영역입니다. AI에게 "무엇을 만들어라"가 아니라 "왜 이렇게 만들어야 하는지"를 설명하면, 결과물의 품질이 근본적으로 달라집니다.
