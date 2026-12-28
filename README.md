# Caffeine-calculator | 카페인 체크

솔버톤 청소년 카페인 관리 교육용 Streamlit 앱.

## 실행
Python 3.11 또는 3.12 권장.
```bash
pip install -r requirements.txt
streamlit run app.py
python -m unittest -v
```

## 네 화면
1. 체중, 날짜, 음료별 함량·수량·시각 입력
2. 기능 선택
3. 섭취량과 청소년 최대 일일 섭취 권고량 비교
4. 체내 잔류량 모델, 예시 기준 도달 시각, 그래프

## 계산
- 청소년 최대 일일 섭취 권고량: 2.5 mg/kg (식약처)
- 반감기 5시간, 분포용적 0.6 L/kg: 성인 대표 문헌값을 적용한 가정
- 7.3 μmol/L: 팀의 예시 가정값이며 숙면을 보장하는 기준이 아니다.
- 분자량 194.19 g/mol → 1.417587 mg/L
- 여러 음료는 각각의 섭취 시각부터 지수 감소하는 잔류량을 합한다.
- 모든 음료 기본 함량은 예시 값이며 제품 표시로 수정해야 한다.
- 계산에 맞춰 취침을 늦추지 않는다. 실제 혈중 농도를 측정하지 않는다.
- 입력은 한 날짜에 한정되며 전날 잔류량은 반영하지 않는다.

## 파일
- app.py: 네 화면과 그래프
- caffeine_model.py: 계산 함수
- test_caffeine_model.py: 가상 데이터 단위 테스트
- requirements.txt: 패키지 목록

## 배포
https://share.streamlit.io/ 에서 GitHub 연결 후 저장소 bsw0622/Caffeine-calculator, 브랜치 main, 실행 파일 app.py 선택. 배포 후 생성된 앱 URL을 제출한다. GitHub Pages는 Python 서버를 직접 실행하지 못한다.

## 출처
- [식약처 최대 일일 섭취 권고량](https://www.mfds.go.kr/brd/m_227/view.do?page=21&seq=27563)
- [NCBI Bookshelf: Caffeine](https://www.ncbi.nlm.nih.gov/books/NBK519490/)
- [PubChem: Caffeine](https://pubchem.ncbi.nlm.nih.gov/compound/2519)

7일 수면 기록, Kaplan–Meier 분석, CSV 저장은 이번 4화면 버전의 범위 밖이며 후속 구현 대상이다.
# 병합 전 레포지터리 기록
https://github.com/Jia-Tan-ge-rin/skjafsfJuhVAIwul


## 새 버전: 3주 카페인 달력

기존 `app.py`는 그대로 보존한다. 새 버전 실행:

```bash
streamlit run calendar_app.py
```

Streamlit Community Cloud에서 main file path를 `calendar_app.py`로 지정한다.
- `calendar_ui/index.html`: 이번 주부터 2주 전까지 총 21일, 월~일 달력 격자 자체를 클릭해 날짜 선택. 날짜 칸 안에 시간·음료명·총 mg을 표시한다.
- 선택된 날짜의 입력·삭제와 현재 잔류량을 동일 화면에서 처리한다. 미래 시각은 입력할 수 없다.
- localStorage로 같은 브라우저/앱 주소의 기록을 보존한다. 서버 DB, 계정 및 기기 간 동기화는 없다. 브라우저 데이터 삭제 시 기록이 사라질 수 있다.
- 달력에 표시되지 않는 과거 저장 기록도 잔류량에 포함하며 30초마다 자동 갱신한다. 한국 시간 기준이다.
- 반감기 5시간 모델의 파라미터를 기존 Python 모듈에서 전달하고, 저장 데이터를 외부로 보내지 않도록 브라우저 JavaScript에서 지수감소식을 계산한다.
- 기본 음료 함량은 예시 값. 실제 제품 표시로 수정한다. 모델 결과는 실측값이 아니다.
- 현재 버전에는 체중별 권고량, 취침시간, 수면 기록 분석을 추가하지 않았다.
