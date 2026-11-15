"""Publica firestore.rules en el proyecto saan-perfumeria.

Uso:
  python scripts/deploy-firestore-rules.py C:\\ruta\\service-account.json
"""
import json
import os
import sys
import urllib.error
import urllib.request

from google.auth.transport.requests import Request
from google.oauth2 import service_account

PROJECT_ID = "saan-perfumeria"
SCOPES = ["https://www.googleapis.com/auth/cloud-platform"]


def call(method, url, token, body=None):
    data = None
    if body is not None:
        data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        method=method,
        headers={
            "Authorization": "Bearer " + token,
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as response:
            raw = response.read().decode("utf-8")
            return response.status, json.loads(raw) if raw.strip() else {}
    except urllib.error.HTTPError as error:
        return error.code, error.read().decode("utf-8", errors="replace")


def main():
    if len(sys.argv) < 2:
        print("Uso: python scripts/deploy-firestore-rules.py <service-account.json>")
        return 1
    key_path = os.path.abspath(sys.argv[1])
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    rules_path = os.path.join(root, "firestore.rules")
    with open(rules_path, encoding="utf-8") as handle:
        rules = handle.read()

    credentials = service_account.Credentials.from_service_account_file(
        key_path, scopes=SCOPES
    )
    credentials.refresh(Request())
    token = credentials.token

    ruleset_url = "https://firebaserules.googleapis.com/v1/projects/%s/rulesets" % PROJECT_ID
    status, response = call(
        "POST",
        ruleset_url,
        token,
        {"source": {"files": [{"name": "firestore.rules", "content": rules}]}},
    )
    if status >= 300:
        print("ERROR al crear el ruleset:", status, response)
        return 1

    ruleset_name = response.get("name")
    print("Ruleset creado:", ruleset_name)

    release_url = (
        "https://firebaserules.googleapis.com/v1/projects/%s/releases/cloud.firestore"
        % PROJECT_ID
    )
    release_payload = {
        "release": {
            "name": "projects/%s/releases/cloud.firestore" % PROJECT_ID,
            "rulesetName": ruleset_name,
        },
        "updateMask": "rulesetName",
    }
    status, response = call("PATCH", release_url, token, release_payload)
    if status >= 300:
        print("ERROR al publicar el release:", status, response)
        return 1

    print("Reglas publicadas correctamente.")
    print("Release:", response.get("name"))
    print("Ruleset activo:", response.get("rulesetName"))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
