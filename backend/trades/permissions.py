import hmac

from django.conf import settings
from rest_framework.exceptions import APIException
from rest_framework.permissions import BasePermission


class PasswordNotConfigured(APIException):
    status_code = 503
    default_detail = "Server password is not configured. Set APP_PASSWORD on the server."
    default_code = "app_password_not_configured"


class InvalidAppPassword(APIException):
    status_code = 401
    default_detail = "Invalid or missing password."
    default_code = "invalid_app_password"


class AppPasswordPermission(BasePermission):
    """Require the X-App-Password header to match the APP_PASSWORD env var."""

    header_name = "HTTP_X_APP_PASSWORD"

    def has_permission(self, request, view) -> bool:
        expected = getattr(settings, "APP_PASSWORD", "")
        if not expected or not expected.strip():
            raise PasswordNotConfigured()

        provided = request.META.get(self.header_name, "")
        if not provided:
            raise InvalidAppPassword("Password required.")

        if not hmac.compare_digest(
            provided.encode("utf-8"), expected.encode("utf-8")
        ):
            raise InvalidAppPassword("Invalid password.")

        return True
