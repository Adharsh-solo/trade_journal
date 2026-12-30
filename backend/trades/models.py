from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models


class Trade(models.Model):
    date = models.DateField()
    stock = models.CharField(max_length=32)
    entry_price = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    exit_price = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    # Entered manually by the user; never calculated from prices. Negative allowed.
    profit_loss = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        null=True,
        blank=True,
    )
    # Set to True when the user closes/archives a month's journal into Profile.
    is_closed = models.BooleanField(default=False)

    class Meta:
        ordering = ["-date", "-id"]

    def __str__(self) -> str:
        return f"{self.date} {self.stock} ({self.profit_loss})"
