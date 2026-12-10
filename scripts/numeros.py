"""Lógica da lista: ler formulários, normalizar números, somar reportes e remover."""

import hashlib
import json
import re
from datetime import date, datetime
from pathlib import Path

import phonenumbers

RAIZ = Path(__file__).resolve().parent.parent
FICHEIRO_NUMEROS = RAIZ / "data" / "numeros.json"
FICHEIRO_REMOVIDOS = RAIZ / "data" / "removidos.json"

# Texto da opção no formulário (reportar.yml) -> chave guardada nos dados.
TIPOS = {
    "Spam / telemarketing": "spam",
    "Burla / phishing": "burla",
    "Chamada silenciosa ou toque curto": "silenciosa",
    "Chamada automática (robô)": "robo",
    "Outro": "outro",
}


class Erro(ValueError):
    """Submissão que não pode ser aceite. A mensagem vai para a issue."""


def ler_formulario(corpo):
    """Corpo de uma issue form ('### Título' seguido do valor) -> dicionário."""
    campos = {}
    titulo = None
    for linha in (corpo or "").replace("\r\n", "\n").split("\n"):
        if linha.startswith("### "):
            titulo = linha[4:].strip()
            # O primeiro título ganha: texto livre não pode substituir um campo.
            if titulo in campos:
                titulo = None
            else:
                campos[titulo] = []
        elif titulo is not None:
            campos[titulo].append(linha)
    resultado = {}
    for chave, linhas in campos.items():
        valor = "\n".join(linhas).strip()
        resultado[chave] = "" if valor == "_No response_" else valor
    return resultado


def normalizar(texto):
    """Devolve (número em E.164, código do país). Sem indicativo assume Portugal."""
    texto = (texto or "").strip()
    if not re.fullmatch(r"\+?[\d\s().\-]{6,30}", texto):
        raise Erro("O número só pode ter dígitos, espaços e um `+` no início.")
    try:
        numero = phonenumbers.parse(texto, "PT")
    except phonenumbers.NumberParseException:
        raise Erro("Não consegui interpretar o número.") from None
    if not phonenumbers.is_valid_number(numero):
        raise Erro(
            "O número não é válido. Para números estrangeiros inclui o indicativo "
            "(por exemplo `+44 …`)."
        )
    e164 = phonenumbers.format_number(numero, phonenumbers.PhoneNumberFormat.E164)
    return e164, phonenumbers.region_code_for_number(numero)


def ler_data(texto, omissao, hoje=None):
    """Data da chamada (AAAA-MM-DD ou DD-MM-AAAA). Vazia -> data de omissão."""
    texto = (texto or "").strip()
    if not texto:
        return omissao
    hoje = hoje or date.today()
    for formato in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y"):
        try:
            valor = datetime.strptime(texto, formato).date()
        except ValueError:
            continue
        if valor > hoje or valor.year < 2000:
            raise Erro("A data da chamada não pode ser no futuro nem anterior a 2000.")
        return valor.isoformat()
    raise Erro("Data não reconhecida. Usa o formato DD-MM-AAAA.")


def impressao(e164):
    """Os removidos guardam-se como hash, para o número deixar de estar publicado."""
    return hashlib.sha256(e164.encode()).hexdigest()


def adicionar(numeros, removidos, corpo, issue, data_omissao):
    """Soma um reporte à lista (altera `numeros`). Devolve a mensagem para a issue."""
    campos = ler_formulario(corpo)
    e164, pais = normalizar(campos.get("Número de telefone"))
    tipo = TIPOS.get(campos.get("Tipo de chamada", ""))
    if tipo is None:
        raise Erro("Falta o tipo de chamada ou não é uma das opções do formulário.")
    quando = ler_data(campos.get("Data da chamada"), data_omissao)

    if impressao(e164) in removidos:
        raise Erro(
            "Este número foi removido a pedido e não volta a ser adicionado "
            "automaticamente."
        )
    if any(issue in n["issues"] for n in numeros):
        return "Este reporte já tinha sido contabilizado."

    registo = next((n for n in numeros if n["e164"] == e164), None)
    if registo is None:
        registo = {
            "e164": e164,
            "pais": pais,
            "tipos": {},
            "meses": {},
            "primeiro": quando,
            "ultimo": quando,
            "total": 0,
            "issues": [],
        }
        numeros.append(registo)

    registo["tipos"][tipo] = registo["tipos"].get(tipo, 0) + 1
    mes = quando[:7]
    registo["meses"][mes] = registo["meses"].get(mes, 0) + 1
    registo["primeiro"] = min(registo["primeiro"], quando)
    registo["ultimo"] = max(registo["ultimo"], quando)
    registo["total"] += 1
    registo["issues"].append(issue)
    numeros.sort(key=lambda n: n["e164"])
    vezes = "1 vez" if registo["total"] == 1 else f"{registo['total']} vezes"
    return f"Aprovado. O número foi reportado {vezes} e aparece no site dentro de minutos."


def remover(numeros, removidos, corpo):
    """Tira um número da lista e bloqueia novas entradas (altera ambos)."""
    e164, _ = normalizar(ler_formulario(corpo).get("Número de telefone"))
    existia = any(n["e164"] == e164 for n in numeros)
    numeros[:] = [n for n in numeros if n["e164"] != e164]
    marca = impressao(e164)
    if marca not in removidos:
        removidos.append(marca)
        removidos.sort()
    if existia:
        return "O número foi removido da lista e deixa de aparecer no site dentro de minutos."
    return "O número não estava na lista; fica bloqueado para não vir a ser adicionado."


def carregar(caminho):
    return json.loads(Path(caminho).read_text(encoding="utf-8"))


def guardar(caminho, dados):
    texto = json.dumps(dados, ensure_ascii=False, indent=2) + "\n"
    Path(caminho).write_text(texto, encoding="utf-8")
