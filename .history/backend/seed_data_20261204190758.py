import urllib.request
import json

API_URL = "https://xch2e37kstblet4x7viuqqb74a0aztje.lambda-url.eu-north-1.on.aws/members"

socios = [
    {"name": "Ana García", "email": "ana@ejemplo.com", "club": "Robótica", "amount": 15, "status": "AL_DIA"},
    {"name": "Carlos Ruiz", "email": "carlos@ejemplo.com", "club": "IA", "amount": 15, "status": "PENDIENTE"},
    {"name": "Lucía Martín", "email": "lucia@ejemplo.com", "club": "Aeroespacial", "amount": 20, "status": "AL_DIA"},
    {"name": "David López", "email": "david@ejemplo.com", "club": "Ciberseguridad", "amount": 15, "status": "PENDIENTE"},
    {"name": "Elena Sanz", "email": "elena@ejemplo.com", "club": "Robótica", "amount": 15, "status": "AL_DIA"}
]

for socio in socios:
    req = urllib.request.Request(
        API_URL,
        data=json.dumps(socio).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST"
    )
    with urllib.request.urlopen(req) as res:
        print("Creado:", res.read().decode())
