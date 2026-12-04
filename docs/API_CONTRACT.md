# 


2. Registrar nuevo socio
   • POST /members
   • Body: { "name": "Carlos Ruiz", "email": "[carlos@ejemplo.com](mailto:carlos@ejemplo.com)", "club": "IA", "amount": 15 }
3. Registrar pago de cuota
   • POST /pay
   • Body: { "memberId": "MEM-101", "amount": 15, "method": "STRIPE" }
4. Enviar recordatorio de impago
   • POST /remind
   • Body: { "memberId": "MEM-101", "name": "Ana García", "amount": 15 }

# Contrato API - Panel de Cuotas SEA

**Base URL:** `https://xch2e37kstblet4x7viuqqb74a0aztje.lambda-url.eu-north-1.on.aws` *(la pegaré aquí en cuanto la active)*

## 1. Obtener socios y métricas

* **GET** `/members`
* **Respuesta 200:**

```json
{
  "kpis": { "totalMembers": 12, "collected": 150.0, "pending": 30.0 },
  "members": [
    {
      "memberId": "MEM-101",
      "name": "Ana García",
      "email": "ana@ejemplo.com",
      "club": "Robótica",
      "amount": 15,
      "status": "PENDIENTE"
    }
  ]
}
```


---

### 3. Tu flujo de trabajo entre VS Code y AWS


1. **Edita siempre en VS Code:** Nunca escribas código directamente en la web de AWS; si cierras la pestaña o haces cambios rápidos, perderás el control de versiones en Git.
2. **Haz** `git push` frecuente: Cada vez que añadas un endpoint o arregles un bug, sube los cambios al repo para que tu pareja tenga el `API_CONTRACT.md` actualizado.
3. **Despliegue en 10 segundos:** Cuando tengas listo `lambda_function.py`, solo tendrás que copiar y pegar su contenido en la consola de **AWS Lambda** y pulsar el botón **Deploy** (y activar **Function URL** para obtener el enlace `https://...` sin ni siquiera tener que configurar API Gateway a mano).

Cuando tengas creados estos archivos en tu VS Code y hecho tu primer commit, avísame y levantamos la función Lambda con su URL pública en 3 minutos.