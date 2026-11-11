from email.headerregistry import Address
from email.message import EmailMessage
from smtplib import SMTP, SMTPException
from ssl import create_default_context

from bancada.core.config import settings


class InvitationMailUnavailable(Exception):
    pass


def require_invitation_mail_config() -> None:
    if (
        not settings.smtp_host
        or not settings.smtp_sender
        or bool(settings.smtp_username) != bool(settings.smtp_password)
    ):
        raise InvitationMailUnavailable("O envio de convites por e-mail ainda não está configurado.")


def send_invitation(email: str, token: str) -> None:
    message = EmailMessage()
    message["From"] = settings.smtp_sender
    message["To"] = Address(addr_spec=email)
    message["Subject"] = "Seu convite para o Bancada"
    message.set_content(
        "Você recebeu um convite para acessar o Bancada. "
        "Use o código abaixo no primeiro acesso para definir sua senha. "
        "Ele é válido por 24 horas e pode ser usado uma vez.\n\n"
        f"{token}\n"
    )
    try:
        with SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
            smtp.starttls(context=create_default_context())
            if settings.smtp_username and settings.smtp_password:
                smtp.login(settings.smtp_username, settings.smtp_password.get_secret_value())
            smtp.send_message(message, to_addrs=[email])
    except (OSError, SMTPException) as error:
        raise InvitationMailUnavailable(
            "O convite ficou pendente. Use o reenvio para tentar novamente."
        ) from error
