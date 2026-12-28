"""통합 달력 앱: 기존 달력 배포 주소와 호환되는 실행 파일."""
from pathlib import Path
import streamlit as st
from streamlit.components.v1 import declare_component
from caffeine_model import HALF_LIFE

st.set_page_config(page_title="카페인 체크 · 달력", page_icon="☕", layout="wide")
# HTML/JavaScript 달력 UI를 Streamlit 안에 불러온다.
calendar = declare_component("caffeine_calendar", path=str(Path(__file__).parent / "calendar_ui"))
calendar(half_life=HALF_LIFE, key="calendar-v1", default=None)
