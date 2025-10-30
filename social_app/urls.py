# social_app/urls.py
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_nested import routers
from .views import (
    UserProfileViewSet, PostViewSet, CommentViewSet, 
    RegisterUserView, CustomAuthToken
)

router = DefaultRouter()
router.register(r'profiles', UserProfileViewSet, basename='profile')
router.register(r'posts', PostViewSet, basename='post')

# Nested router for comments under posts: /api/posts/{post_pk}/comments/
posts_router = routers.NestedSimpleRouter(router, r'posts', lookup='post')
posts_router.register(r'comments', CommentViewSet, basename='post-comments')

urlpatterns = [
    path('', include(router.urls)),           # Top-level API routes
    path('', include(posts_router.urls)),     # Nested API routes

    path('register/', RegisterUserView.as_view(), name='register'),
    path('login/', CustomAuthToken.as_view(), name='login'),
]