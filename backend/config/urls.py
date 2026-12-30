"""URL configuration for the trade journal API."""
from django.http import JsonResponse
from django.urls import include, path


def ping(request):
    """Lightweight public uptime check (outside /api/, exposes no data)."""
    return JsonResponse({"status": "ok"})


urlpatterns = [
    path("ping/", ping, name="ping"),
    path("api/", include("trades.urls")),
]
