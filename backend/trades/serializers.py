from rest_framework import serializers

from .models import Trade


def _is_no_trade_label(value: str) -> bool:
    return value.strip().lower() == "no trade"


class TradeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Trade
        fields = [
            "id",
            "date",
            "stock",
            "entry_price",
            "exit_price",
            "profit_loss",
            "is_closed",
        ]
        read_only_fields = ["id", "is_closed"]

    def validate_stock(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Stock cannot be empty.")
        return cleaned

    def to_internal_value(self, data):
        try:
            return super().to_internal_value(data)
        except serializers.ValidationError as exc:
            errors = dict(exc.detail)
            stock_val = str(data.get("stock", "")) if isinstance(data, dict) else ""
            if not _is_no_trade_label(stock_val) and not self.partial:
                for field in ("entry_price", "exit_price", "profit_loss"):
                    if field not in errors and (
                        not isinstance(data, dict) or data.get(field) in (None, "")
                    ):
                        errors[field] = ["This field is required."]
            raise serializers.ValidationError(errors)

    def validate(self, attrs):
        stock = attrs.get("stock", self.instance.stock if self.instance else "")
        if _is_no_trade_label(stock):
            attrs["stock"] = "No Trade"
            attrs.setdefault("entry_price", None)
            attrs.setdefault("exit_price", None)
            attrs.setdefault("profit_loss", None)
            return attrs

        # Real trades still require all three decimal money fields.
        errors = {}
        for field in ("entry_price", "exit_price", "profit_loss"):
            if field in attrs:
                value = attrs[field]
            elif self.instance is not None:
                value = getattr(self.instance, field)
            else:
                value = None
            if value is None:
                errors[field] = "This field is required."
        if errors:
            raise serializers.ValidationError(errors)
        return attrs
