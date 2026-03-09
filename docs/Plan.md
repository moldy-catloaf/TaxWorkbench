# Tax Workbench - Implementation Plan (v4.2)

> 도메인 전문가, 아키텍트, 개발자, 디자이너 4인의 전문가 협의를 통해 도출된 구현 계획서
> TaxDome, Karbon, WEHAGO T, Airtable, Linear 심층 벤치마킹 기반

## 문서 구조

이 Plan은 관리 편의를 위해 분류별 파일로 분할되어 있다.

| 파일 | 내용 | 핵심 키워드 |
|------|------|-----------|
| [Plan-00-Vision.md](Plan-00-Vision.md) | 목적 정의: "엑셀보다 강력한"의 의미 | 벤치마킹, 방향성, 차별화 |
| [Plan-01-Domain.md](Plan-01-Domain.md) | 도메인 전문가 분석 | 비즈니스 규칙 6가지, 파급 효과, 데이터 모델, 변경 이력 |
| [Plan-02-Architecture.md](Plan-02-Architecture.md) | 아키텍트 설계 | Hexagonal, 동시성, Auditing, Preloaded Index, Cloud PaaS |
| [Plan-03-Backend.md](Plan-03-Backend.md) | 개발자 구현 계획 | 기술 스택, API 설계, Sprint Plan, 테스트 전략 |
| [Plan-04-Frontend-UX.md](Plan-04-Frontend-UX.md) | 디자이너 UX/UI + 디렉토리 구조 | 레이아웃, 편집 모델, 키보드, 색상, 접근성, 컴포넌트 |
| [Plan-05-Consensus.md](Plan-05-Consensus.md) | 합의 사항 + 검증 + 트레이드오프 | 기술 결정, 위험 요소, 차별화, 오버헤드 분석 |
| **[Plan-06-Extensibility.md](Plan-06-Extensibility.md)** | **사용자 확장성 (v4.2 신규)** | **행 추가/삭제, 콤보박스, 컨텍스트 메뉴, 열 커스터마이징** |

## 빠른 참조

### 핵심 아키텍처
- **패턴**: Hexagonal Architecture (Ports & Adapters) -> [Plan-02](Plan-02-Architecture.md)
- **데이터 로딩**: Hybrid Preloaded Index (NDJSON 스트리밍 + IndexedDB 캐시) -> [Plan-02 #2.5](Plan-02-Architecture.md)
- **동시성**: Optimistic Lock + ETag + 3-way Merge UI -> [Plan-02 #2.3](Plan-02-Architecture.md)
- **변경 이력**: Domain Event + AFTER_COMMIT 비동기 -> [Plan-02 #2.4](Plan-02-Architecture.md)

### 도메인 규칙
- VIP 전담 관리, CORPORATE 검증, INACTIVE 제한, 상태 전이, Tier 연동, 마감일 자동 -> [Plan-01](Plan-01-Domain.md)

### 프론트엔드 핵심
- **편집 모델**: 클릭 -> 선택 -> Enter/F2 -> 편집 (2단계) -> [Plan-04 #4.3](Plan-04-Frontend-UX.md)
- **키보드**: 3-Tier 체계 (Excel 동일 + 범위 선택 + 커맨드) -> [Plan-04 #4.4](Plan-04-Frontend-UX.md)
- **사용자 확장성**: 행 CRUD, 콤보박스, 열 관리, 컨텍스트 메뉴 -> [Plan-06](Plan-06-Extensibility.md)

### 구현 우선순위
- Phase 1-4 Sprint Plan -> [Plan-03 #3.5](Plan-03-Backend.md)
- 확장성 기능 Phase 매핑 -> [Plan-06 구현 순서](Plan-06-Extensibility.md)

---

> **v4.2 변경사항**: Plan.md를 7개 분류 파일로 분할. Plan-06-Extensibility.md 신규 추가 (사용자 확장성: 구글 시트 갭 분석, P0/P1/P2 우선순위별 구현 계획). Plan-04에 컨텍스트 메뉴/열 설정 컴포넌트 추가. Plan-05에 확장성 우선순위 반영.

> **v4.3 변경사항**: 3-Agent 시뮬레이션(kimtax 72점/parkacct/choirookie) 결과 + 사용자 직접 피드백 전면 반영. Plan-04에 §4.15 알림 시스템(3계층), §4.16 인터랙션 디자인(hover/animation/cursor), §4.17 조건부 서식 추가. Plan-06에 3-Agent 피드백 종합 + P0-6~9(Bulk 조작, 에러 메시지, 한국어 매핑) + P1-6~9(알림 센터, 누적 메모, DONE 롤백, bizNo 검색) + P2-4~6(엑셀 업로드, 업무 템플릿, 커스텀 조건부 서식) 추가. Plan-05에 차별화 포인트 5개 + 검증 기준 6개 추가.
