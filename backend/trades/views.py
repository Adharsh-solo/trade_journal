import re

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from .models import Trade
from .permissions import AppPasswordPermission
from .serializers import TradeSerializer

MONTH_PATTERN = re.compile(r"^(\d{4})-(0[1-9]|1[0-2])$")


def _parse_month(month_value: str) -> tuple[int, int]:
    match = MONTH_PATTERN.match(month_value.strip())
    if not match:
        raise ValidationError(
            {"month": "Use YYYY-MM format (for example, 2026-12)."}
        )
    return int(match.group(1)), int(match.group(2))


class TradeViewSet(viewsets.ModelViewSet):
    serializer_class = TradeSerializer
    permission_classes = [AppPasswordPermission]

    def get_queryset(self):
        queryset = Trade.objects.all()

        month_param = self.request.query_params.get("month")
        if month_param:
            year, month = _parse_month(month_param)
            queryset = queryset.filter(date__year=year, date__month=month)

        closed_param = self.request.query_params.get("closed")
        if closed_param is not None:
            normalized = closed_param.strip().lower()
            if normalized in {"true", "1", "yes"}:
                queryset = queryset.filter(is_closed=True)
            elif normalized in {"false", "0", "no"}:
                queryset = queryset.filter(is_closed=False)
            else:
                raise ValidationError({"closed": "Use 'true' or 'false'."})

        return queryset

    @action(detail=False, methods=["post"])
    def close(self, request):
        """Close (archive) open trades into Profile, optionally for a single YYYY-MM month."""
        queryset = Trade.objects.filter(is_closed=False)
        month_param = request.data.get("month")
        if month_param:
            year, month = _parse_month(str(month_param))
            queryset = queryset.filter(date__year=year, date__month=month)

        months = sorted({d.strftime("%Y-%m") for d in queryset.values_list("date", flat=True)})
        closed_count = queryset.update(is_closed=True)
        return Response(
            {"closed_count": closed_count, "months": months},
            status=status.HTTP_200_OK,
        )

    @action(detail=False, methods=["post"])
    def reopen(self, request):
        """Reopen an archived YYYY-MM month back into the active journal."""
        month_param = request.data.get("month")
        if not month_param:
            raise ValidationError({"month": "Month (YYYY-MM) is required to reopen."})

        year, month = _parse_month(str(month_param))
        queryset = Trade.objects.filter(
            is_closed=True, date__year=year, date__month=month
        )
        reopened_count = queryset.update(is_closed=False)
        return Response(
            {"reopened_count": reopened_count, "month": str(month_param).strip()},
            status=status.HTTP_200_OK,
        )
