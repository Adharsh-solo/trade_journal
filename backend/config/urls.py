"""URL configuration for the trade journal API."""
from django.urls import include, path

urlpatterns = [
    path("api/", include("trades.urls")),
]
