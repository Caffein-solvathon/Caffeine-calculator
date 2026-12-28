"""Streamlit 앱: 입력 → 기능 선택 → 섭취량 / 잔류량 모델."""
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import altair as alt
import pandas as pd
import streamlit as st

from caffeine_model import (
    HALF_LIFE, VD, TARGET_UMOL, TARGET_MG_L,
    daily_limit, total_mg, target_amount, remaining_mg,
    concentration_mg_l, crossing_time,
)

st.set_page_config(page_title="카페인 체크", page_icon="☕", layout="centered")

# 음료별 기본값: 질병관리청 안내의 대표값 또는 명시된 예시 값
DRINKS = {
    "에너지음료 (250 mL)": (80.0, "질병관리청 대표값"),
    "커피음료 (250 mL)": (103.0, "질병관리청 대표값"),
    "전문점 커피 (400 mL)": (132.0, "질병관리청 대표값"),
    "콜라 (355 mL)": (35.0, "예시 값"),
    "녹차 (티백 1개)": (22.0, "질병관리청 대표값"),
    "커피믹스 (12 g)": (56.0, "질병관리청 대표값"),
    "직접 입력 / 기타 식품": (0.0, "예시 값: 제품 표시를 입력하세요"),
}

if "page" not in st.session_state:
    st.session_state.page = 1
if "records" not in st.session_state:
    st.session_state.records = []


def go(page):
    # 버튼을 누르면 입력 자료는 유지하고 화면 번호만 바꾼다.
    st.session_state.page = page
    st.rerun()


def fmt(when):
    return when.strftime("%m월 %d일 %H:%M")


def input_page():
    st.header("1. 오늘의 카페인 기록")
    st.caption("고등학생(청소년) 대상 · 실제 섭취 또는 예정 섭취를 입력하세요.")
    now = datetime.now(ZoneInfo("Asia/Seoul"))
    saved = st.session_state.records
    weight = st.number_input(
        "몸무게 (kg)", min_value=1.0, max_value=300.0,
        value=st.session_state.get("weight"), step=0.1,
        placeholder="몸무게를 입력하세요", key="input_weight",
    )
    day = st.date_input("섭취 날짜 (한국 시간)", value=st.session_state.get("day", now.date()))
    count = st.number_input(
        "음료 기록 개수", min_value=1, max_value=20,
        value=max(1, len(saved)), step=1,
        help="섭취 시각이 다르면 같은 음료도 별도로 기록하세요.",
    )
    records = []
    options = list(DRINKS)
    for i in range(count):
        old = saved[i] if i < len(saved) else None
        st.markdown(f"**음료 {i + 1}**")
        drink = st.selectbox(
            "음료 종류", options,
            index=options.index(old["drink"]) if old else 0,
            key=f"drink_{i}",
        )
        default_mg, source = DRINKS[drink]
        if old and old["drink"] == drink:
            default_mg = old["mg"]
        st.caption(f"기본값 출처: {source}. 실제 제품의 1개당 함량을 확인하세요.")
        c1, c2 = st.columns(2)
        with c1:
            quantity = st.number_input(
                "수량 (개/잔)", min_value=1, max_value=20,
                value=old["quantity"] if old else 1, step=1, key=f"qty_{i}",
            )
        with c2:
            mg = st.number_input(
                "1개당 카페인 (mg)", min_value=0.0, max_value=1000.0,
                value=default_mg, step=1.0, key=f"mg_{i}_{drink}",
            )
        at = st.time_input(
            "섭취 또는 예정 시각", value=old["when"].time() if old else now.time().replace(second=0, microsecond=0),
            step=60, key=f"time_{i}",
        )
        records.append({"drink": drink, "quantity": quantity, "mg": mg,
                        "when": datetime.combine(day, at)})
        st.caption(f"이 기록의 카페인: {quantity * mg:.1f} mg")
        st.divider()

    if st.button("확인", type="primary", use_container_width=True):
        if weight is None or not 1 <= weight <= 300:
            st.error("몸무게를 1~300 kg 범위의 숫자로 입력하세요. (입력 검사용 범위)")
            return
        st.session_state.weight = weight
        st.session_state.day = day
        st.session_state.records = records
        go(2)


def menu_page():
    st.header("2. 어떤 내용을 확인할까요?")
    st.caption(f"입력한 기록 {len(st.session_state.records)}건")
    if st.button("카페인 섭취량 계산", type="primary", use_container_width=True):
        go(3)
    if st.button("취침시간 계산 (잔류량 모델)", use_container_width=True):
        go(4)
    if st.button("← 입력 수정"):
        go(1)


def intake_page():
    st.header("3. 카페인 섭취량 계산")
    records = st.session_state.records
    weight = st.session_state.weight
    amount = total_mg(records)
    limit = daily_limit(weight)
    c1, c2 = st.columns(2)
    c1.metric("입력한 총 섭취량", f"{amount:.1f} mg")
    c2.metric("청소년 최대 일일 섭취 권고량", f"{limit:.1f} mg")
    st.progress(min(amount / limit, 1.0))
    st.write(f"최대 권고량 대비 {amount / limit * 100:.1f}%")
    if amount > limit:
        st.warning(f"최대 권고량을 {amount - limit:.1f} mg 초과했습니다. 추가 카페인 섭취를 피하세요.")
    elif amount == limit:
        st.warning("최대 권고량에 도달했습니다. 추가 카페인 섭취를 피하세요.")
    else:
        st.info("입력량은 최대 권고량 미만입니다. 다만 이 범위에서도 수면 방해나 부작용이 생길 수 있습니다.")
    st.caption("최대 권고량은 섭취 목표량이나 안전을 보장하는 양이 아닙니다.")
    st.dataframe(pd.DataFrame([
        {"음료": r["drink"], "시각": fmt(r["when"]), "수량": r["quantity"],
         "1개당 mg": r["mg"], "합계 mg": r["quantity"] * r["mg"]}
        for r in records
    ]), hide_index=True, use_container_width=True)
    with st.expander("계산 원리"):
        st.write("총 섭취량 = 각 음료의 수량 × 1개당 함량을 모두 더한 값")
        st.write(f"최대 권고량 = {weight:g} × 2.5 = {limit:.1f} mg")
    if st.button("← 기능 선택"):
        go(2)


def decay_chart(records, weight, end):
    # 10분 간격과 각 섭취 직전·직후를 포함하여 잔류량 변화를 표현한다.
    first = min(r["when"] for r in records)
    times = {first, end}
    t = first
    while t < end:
        times.add(t)
        t += timedelta(minutes=10)
    for r in records:
        at = r["when"]
        times.add(at)
        if at > first:
            times.add(at - timedelta(seconds=1))
    rows = []
    for t in sorted(times):
        amount = remaining_mg(records, t)
        rows.append({"시각": t, "잔류량": amount,
                     "추정 농도": concentration_mg_l(amount, weight)})
    data = pd.DataFrame(rows)
    line = alt.Chart(data).mark_line(point=len(rows) == 1).encode(
        x=alt.X("시각:T", title="시간 (한국 시간)", axis=alt.Axis(format="%m/%d %H:%M", labelAngle=-30),
                scale=alt.Scale(type="utc")),
        y=alt.Y("잔류량:Q", title="예상 체내 카페인 양 (mg)", scale=alt.Scale(zero=True)),
        tooltip=[alt.Tooltip("시각:T", format="%m/%d %H:%M"),
                 alt.Tooltip("잔류량:Q", title="잔류량 (mg)", format=".2f"),
                 alt.Tooltip("추정 농도:Q", title="추정 농도 (mg/L)", format=".3f")],
    )
    rule = alt.Chart(pd.DataFrame({"기준량": [target_amount(weight)]})).mark_rule(
        color="#D97706", strokeDash=[6, 4]
    ).encode(y="기준량:Q", tooltip=[alt.Tooltip("기준량:Q", format=".2f", title="예시 기준량 (mg)")])
    st.altair_chart((line + rule).properties(height=320), use_container_width=True)
    st.caption("주황색 점선: 팀의 예시 기준량 · 선: 단순 모델 추정량 · 실제 측정값 아님")


def sleep_page():
    st.header("4. 취침시간 계산 — 잔류량 모델")
    st.warning("7.3 μmol/L는 숙면을 보장하는 의학적 기준이 확인되지 않은 팀의 예시 가정값입니다. 계산 결과에 맞춰 취침을 늦추지 마세요.")
    records = st.session_state.records
    weight = st.session_state.weight
    end = crossing_time(records, weight)
    last = max(r["when"] for r in records)
    target = target_amount(weight)
    st.metric("예시 기준 농도", f"{TARGET_MG_L:.3f} mg/L")
    st.metric("예시 기준에 해당하는 체내 양", f"{target:.2f} mg")
    st.metric("모델상 기준 이하 도달 시각", fmt(end))
    if end == last:
        st.info("마지막 기록 직후 모델 추정량이 이미 예시 기준 이하입니다. 실제 수면 가능 여부는 알 수 없습니다.")
    else:
        hours = (end - last).total_seconds() / 3600
        st.write(f"마지막 섭취 시각({fmt(last)})부터 약 {hours:.2f}시간 후입니다.")
    amount = remaining_mg(records, end)
    st.write(f"도달 시점 예상 잔류량: {amount:.2f} mg · 예상 농도: {concentration_mg_l(amount, weight):.3f} mg/L")
    st.subheader("시간에 따른 예상 체내 카페인 양")
    decay_chart(records, weight, end)
    if total_mg(records) > daily_limit(weight):
        st.warning("입력한 하루 섭취량이 청소년 최대 권고량을 초과했습니다.")
    st.info("평소 취침 시간을 유지하고 수면 시간을 충분히 확보하세요. 늦은 시간 카페인 섭취를 줄이는 것이 우선입니다.")
    with st.expander("계산 원리 및 모델의 한계"):
        st.latex(r"C=7.3\times194.19/1000\ \mathrm{mg/L}")
        st.latex(r"A_{target}=C\times0.6\times W")
        st.latex(r"A(t)=\sum_{t_i\leq t}D_i\cdot 2^{-(t-t_i)/5}")
        st.write("W: 체중(kg), D_i: 각 섭취량(mg), t와 t_i: 시간(h)")
        st.write(f"반감기 {HALF_LIFE:g}시간, 분포용적 {VD:g} L/kg은 성인 문헌 대표값을 이용한 모델 가정이며 개인 실측값이 아닙니다.")
        st.write("섭취 즉시 흡수·분포, 일정한 반감기, 이전 날짜의 잔류량 없음, 추가 섭취 없음으로 단순화했습니다. 개인차, 실제 흡수 지연, 건강 상태와 약물 영향 등은 반영하지 않습니다.")
    if st.button("← 기능 선택"):
        go(2)


st.title("☕ 카페인 체크")
st.caption("청소년 카페인 섭취 관리 · 솔버톤 교육용 프로젝트")
pages = {1: input_page, 2: menu_page, 3: intake_page, 4: sleep_page}
if st.session_state.page != 1 and not st.session_state.records:
    st.session_state.page = 1
pages[st.session_state.page]()
with st.expander("출처 및 안내"):
    st.markdown(
        "- [식약처: 고카페인 함유 문구 한번 더 확인해 보세요](https://www.mfds.go.kr/brd/m_227/view.do?seq=27563)\n"
        "- [질병관리청: 청소년의 카페인 음료 섭취](https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6615)\n"
        "- [NCBI Bookshelf: Caffeine (반감기·분포용적)](https://www.ncbi.nlm.nih.gov/books/NBK519490/)\n"
        "- [PubChem: Caffeine (분자량)](https://pubchem.ncbi.nlm.nih.gov/compound/2519)"
    )
    st.caption("교육용 계산기이며 진단·치료 또는 안전한 취침 시각을 결정하는 도구가 아닙니다. 입력 자료는 현재 앱 세션에만 보관하며 별도 파일이나 DB에 저장하지 않습니다.")
