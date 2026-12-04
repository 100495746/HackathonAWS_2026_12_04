import json
import os
import uuid
from datetime import datetime
import boto3
from decimal import Decimal

dynamodb = boto3.resource('dynamodb')
sns = boto3.client('sns')

MEMBERS_TABLE = dynamodb.Table('SEA_Members')
PAYMENTS_TABLE = dynamodb.Table('SEA_Payments')
# Pega aquí el ARN de tu tema SNS si lo creaste, o déjalo vacío si usas mock en demo
SNS_TOPIC_ARN = os.environ.get('SNS_TOPIC_ARN', '')

class DecimalEncoder(json.JSONEncoder):
    def default(self, obj):
        if isinstance(obj, Decimal):
            return float(obj)
        return super().default(obj)

def response(status_code, body):
    return {
        'statusCode': status_code,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type'
        },
        'body': json.dumps(body, cls=DecimalEncoder)
    }

def lambda_handler(event, context):
    method = event.get('requestContext', {}).get('http', {}).get('method') or event.get('httpMethod', 'GET')
    path = event.get('rawPath') or event.get('path', '/')

    if method == 'OPTIONS':
        return response(200, {'message': 'OK'})

    try:
        # 1. GET /members -> Lista todos los socios y calcula KPIs para el dashboard
        if method == 'GET' and path.endswith('/members'):
            items = MEMBERS_TABLE.scan().get('Items', [])
            total_recaudado = sum(float(m.get('amount', 0)) for m in items if m.get('status') == 'AL_DIA')
            total_pendiente = sum(float(m.get('amount', 0)) for m in items if m.get('status') != 'AL_DIA')
            return response(200, {
                'kpis': {
                    'totalMembers': len(items),
                    'collected': total_recaudado,
                    'pending': total_pendiente
                },
                'members': items
            })

        # 2. POST /members -> Crea un socio nuevo
        elif method == 'POST' and path.endswith('/members'):
            body = json.loads(event.get('body') or '{}')
            member_id = f"MEM-{str(uuid.uuid4())[:6].upper()}"
            item = {
                'memberID': member_id,
                'name': body.get('name', 'Socio Nuevo'),
                'email': body.get('email', ''),
                'club': body.get('club', 'General'),
                'amount': Decimal(str(body.get('amount', 15))),
                'status': body.get('status', 'PENDIENTE'),
                'updatedAt': datetime.utcnow().isoformat()
            }
            MEMBERS_TABLE.put_item(Item=item)
            return response(201, item)

        # 3. POST /pay -> Marca cuota como pagada y guarda recibo en SEA_Payments
        elif method == 'POST' and path.endswith('/pay'):
            body = json.loads(event.get('body') or '{}')
            member_id = body.get('memberId')
            method_used = body.get('method', 'TARJETA')

            MEMBERS_TABLE.update_item(
                Key={'memberId': member_id},
                UpdateExpression='SET #st = :s, updatedAt = :u',
                ExpressionAttributeNames={'#st': 'status'},
                ExpressionAttributeValues={':s': 'AL_DIA', ':u': datetime.utcnow().isoformat()}
            )

            payment_id = f"PAY-{str(uuid.uuid4())[:8].upper()}"
            payment = {
                'paymentID': payment_id,
                'memberId': member_id,
                'amount': Decimal(str(body.get('amount', 15))),
                'method': method_used,
                'paidAt': datetime.utcnow().isoformat()
            }
            PAYMENTS_TABLE.put_item(Item=payment)
            return response(200, {'message': 'Pago registrado', 'payment': payment})

        # 4. POST /remind -> Dispara alerta de impago (SNS + registro)
        elif method == 'POST' and path.endswith('/remind'):
            body = json.loads(event.get('body') or '{}')
            name = body.get('name', 'Socio')
            amount = body.get('amount', 15)
            msg = f"Aviso de SEA: Hola {name}, tienes una cuota pendiente de {amount} EUR. Consulta tu estado aquí: https://seacuotas.amplify.app"

            if SNS_TOPIC_ARN:
                sns.publish(
                    TopicArn=SNS_TOPIC_ARN,
                    Subject='Recordatorio de Cuota - SEA',
                    Message=msg
                )
            return response(200, {'message': 'Recordatorio enviado', 'detail': msg})

        return response(404, {'error': f'Ruta no encontrada: {method} {path}'})

    except Exception as e:
        return response(500, {'error': str(e)})
