# mysocialapp_backend/urls.py
from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('social_app.urls')), # All your API endpoints will be prefixed with /api/
]