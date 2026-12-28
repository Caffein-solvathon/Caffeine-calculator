"""카페인 계산식만 모아 둔 파일. 화면과 독립적으로 검사할 수 있다."""
from datetime import timedelta
from math import log2, ceil

HALF_LIFE = 5.0  # 시간: 평균 성인 문헌값을 단순화한 모델 가정
VD = 0.6  # L/kg: 성인 문헌 대표값, 개인 측정값 아님
MOLAR_MASS = 194.19  # g/mol: PubChem
TARGET_UMOL = 7.3  # Baur et al. (2024), 성인 수면 뇌파 연구 참고 농도; 숙면 기준 아님
TARGET_MG_L = TARGET_UMOL * MOLAR_MASS / 1000
LIMIT_PER_KG = 2.5  # 식약처 청소년 최대 일일 섭취 권고량


def daily_limit(weight):
    return LIMIT_PER_KG * weight


def total_mg(records):
    return sum(r["quantity"] * r["mg"] for r in records)


def target_amount(weight):
    return TARGET_MG_L * VD * weight


def remaining_mg(records, when):
    # 섭취 시각이 서로 다른 음료의 잔류량을 각각 계산하고 합친다.
    return sum(
        r["quantity"] * r["mg"] * 2 ** (
            -(when - r["when"]).total_seconds() / 3600 / HALF_LIFE
        )
        for r in records if r["when"] <= when
    )


def concentration_mg_l(amount, weight):
    return amount / (VD * weight)


def crossing_time(records, weight):
    # 마지막 섭취 뒤 추가 섭취가 없다고 가정한다.
    last = max(r["when"] for r in records)
    amount = remaining_mg(records, last)
    target = target_amount(weight)
    if amount <= target:
        return last
    hours = HALF_LIFE * log2(amount / target)
    # 표시한 분 단위 시각에서 목표량을 초과하지 않도록 올림한다.
    return last + timedelta(minutes=ceil(hours * 60))
