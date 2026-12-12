FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /srv

# Instala só as dependências primeiro (camada em cache enquanto o pyproject não mudar)
COPY pyproject.toml ./
RUN pip install --no-cache-dir --upgrade pip \
 && python -c "import tomllib,subprocess;d=tomllib.load(open('pyproject.toml','rb'))['project']['dependencies'];subprocess.check_call(['pip','install','--no-cache-dir',*d])"

COPY alembic.ini ./
COPY alembic ./alembic
COPY app ./app
COPY amostras ./amostras
COPY scripts ./scripts

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
