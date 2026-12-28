# Caffeine-calculator | 카페인 체크

솔버톤 청소년 카페인·수면 관리 교육용 Streamlit 앱.

## 실행 및 배포

Python 3.11 또는 3.12 권장.

```bash
pip install -r requirements.txt
streamlit run app.py
python -m unittest -v
```

Streamlit Community Cloud(https://share.streamlit.io/)에서 저장소 `Caffein-solvathon/Caffeine-calculator`, 브랜치 `main`, 실행 파일 `app.py`를 지정한다. 기존 달력 배포의 `calendar_app.py`도 동일한 통합 앱을 실행한다. 이전 4화면은 `streamlit run legacy_app.py`로 실행 가능하다.

## 화면과 기능

### 4페이지 이동 방식

1. 달력에서 날짜를 선택하고 음료를 각각 추가한 뒤 몸무게를 입력하고 확인한다. 청소년 기본 연령대 및 예시 취침·기상 시각은 수정 가능하다.
2. 카페인 섭취량 계산 / 취침시간 계산 중 선택한다. 입력 화면으로 돌아갈 수 있다.
3. 선택 날짜 음료별 함량×수량, 총섭취량, 최대 일일 권고량 및 비율·초과 여부를 확인한다. 기능 선택으로 돌아간다.
4. 모든 저장 섭취 기록을 기준으로 현재 잔류량, 참고 농도 도달 예상 시각, 예정 취침 시각의 추정량 및 그래프를 확인한다. 기존 수면 일지·7일 수면 분석·Kaplan–Meier·CSV는 접이식 메뉴에서 이용한다. 기능 선택으로 돌아간다.

개편 계획: [DEVELOPMENT_PLAN.md](DEVELOPMENT_PLAN.md). 페이지 전환 시 기존 달력 및 저장 키를 유지한다.

### 세부 기능

- 3주 달력 (지지난주 → 지난주 → 이번 주), 날짜 칸을 직접 클릭해 음료와 수면 기록 입력.
- 날짜별 음료명·시각·총 mg, 수량·제품 표시 함량, 기록 삭제. 미래 실제 섭취는 입력 불가.
- 현재 잔류량은 달력에 보이지 않는 이전 저장 기록까지 포함. 한국 시간, 30초마다 갱신.
- 체중, 연령대(13~18세 청소년 / 19~60세 일반 성인), 평소 취침·기상 시각 저장.
- 선택 날짜의 총섭취량과 최대 일일 섭취 권고량 비교.
- 현재 추정 혈장 농도, 체중별 연구 참고 잔류량, 참고 농도 이하 도달 예상 시각, 예정 취침 시점의 추정량과 농도, 잔류량 그래프.
- 일반 권장 수면시간 하한 및 예정 기상 시각에 따른 입면 목표, 수면 기회 비교.
- 선택 기상 날짜에 취침 날짜·시각, 기상 시각, 입면 소요, 중간 각성, 아침 피로도, 기상 유형을 저장·수정·삭제.
- 최근 7일 기록의 평균 추정 수면시간, 권장 하한 대비 부족 합계, 평균 입면·피로도.
- Kaplan–Meier 계단 그래프 및 위험집단 계산표, 자연 기상은 사건(1), 강제 기상은 우측 중도절단(0).
- 카페인 전체 기록, 최근 7일 수면, KM 분석의 CSV 다운로드.

## 계산과 한계

- 식약처: 청소년 2.5 mg/kg, 성인 400 mg. 최대 섭취 권고량은 안전 보장량이나 목표량이 아니다. 18세는 고등학생 대상 앱의 보수적 정책으로 청소년 기준을 적용한다.
- 카페인 반감기 5시간, 겉보기 분포용적 0.6 L/kg: 성인 대표 문헌값을 적용한 모델 가정.
- 7.3 μmol/L는 Baur et al. (2024)의 성인 수면 뇌파 연구 참고 농도이며, 숙면의 안전 기준이 아니다.
- 분자량 194.19 g/mol → 1.417587 mg/L. 참고 잔류량 = 1.417587 × 0.6 × 체중(kg).
- A(t) = Σ Dᵢ × 2^(-(t−tᵢ)/5), C(t)=A(t)/(0.6 × 체중). 추가 섭취가 없을 때 기준 도달 시간은 max(0, 5 × log₂(현재량/참고량)), 현재량이 0일 때 0시간.
- 예측 시각에 맞추어 취침을 늦추지 않는다. 청소년 권장 수면 8~10시간, 성인 7시간 이상(AASM).
- 수면시간 = 기상−취침−입면 소요−중간 각성. 낮잠 미반영. 부족 합계는 기록된 날만 권장 하한과 비교한다. 개인별 필요 수면시간의 추정치가 아니다.
- KM: S(t)=Π(1−dᵢ/nᵢ). 7일 내 동일인의 반복 관측과 강제 기상은 독립성·비정보성 중도절단 가정을 만족하지 않을 수 있으므로 탐색용이다. 자연 기상 사건이 없으면 중앙값 등을 추정할 수 없다.
- 음료 기본 함량 및 초기 수면 일지 시각은 예시 값. 실제 제품 및 기록으로 바꾼다. 임신·수유, 질병·약물 상황에는 개인화하지 않는다.
- 개인 설정, 카페인, 수면 기록은 브라우저 localStorage에 저장한다. 서버 DB나 계정 간 동기화는 없으며 브라우저 데이터 삭제 시 사라질 수 있다. 기존 달력 저장 키를 유지한다. 같은 앱 주소 및 브라우저에서 저장소가 허용되어야 기록이 유지된다.

## 파일 구조

- `app.py`, `calendar_app.py`: Streamlit 진입점. 동일 달력 컴포넌트를 실행.
- `calendar_ui/index.html`: 달력, 입력 폼, 기록 저장, 기본 잔류량 계산.
- `calendar_ui/analysis_model.js`: 권고량, 기준 도달 시각, 수면시간, KM 및 CSV 계산 함수.
- `calendar_ui/analysis_ui.js`: 개인 설정, 분석 결과·그래프, 수면 일지와 내보내기.
- `legacy_app.py`: 이전 4화면 버전 보존.
- `caffeine_model.py`, `test_caffeine_model.py`: 기존 Python 계산 모듈과 테스트.
- `requirements.txt`: Python 패키지.

## 참고 자료

- [식약처 최대 일일 섭취 권고량](https://www.mfds.go.kr/brd/m_227/view.do?seq=27563)
- [Baur et al. (2024), J Sleep Res. DOI 10.1111/jsr.14140](https://pubmed.ncbi.nlm.nih.gov/38221756/)
- [NCBI Bookshelf: Caffeine](https://www.ncbi.nlm.nih.gov/books/NBK519490/)
- [PubChem: Caffeine](https://pubchem.ncbi.nlm.nih.gov/compound/2519)
- [AASM 소아·청소년 수면 권고](https://pmc.ncbi.nlm.nih.gov/articles/PMC4877308/)
- [AASM 성인 수면 권고](https://pmc.ncbi.nlm.nih.gov/articles/PMC4442216/)

## 병합 전 레포지터리 기록

https://github.com/Jia-Tan-ge-rin/skjafsfJuhVAIwul
