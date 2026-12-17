FROM python:3.12-slim
WORKDIR /press
RUN useradd -m -u 10001 press
COPY requirements.txt .
RUN pip install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cpu -r requirements.txt
ENV NUMBA_CACHE_DIR=/tmp/numba OMP_NUM_THREADS=2 PRESS_DATA=/data PYTHONUNBUFFERED=1
COPY etchpress etchpress
USER press
