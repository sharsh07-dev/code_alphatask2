# social_app/views.py
from rest_framework import viewsets, status, generics
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny, IsAuthenticatedOrReadOnly
from django.contrib.auth.models import User
from django.shortcuts import get_object_or_404 # Import get_object_or_404

from .models import UserProfile, Post, Comment
from .serializers import (
    UserSerializer, UserProfileSerializer, PostSerializer, 
    CommentSerializer, RegisterSerializer
)

from rest_framework.authtoken.views import ObtainAuthToken
from rest_framework.authtoken.models import Token


# --- Authentication Views ---
class RegisterUserView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = [AllowAny]
    serializer_class = RegisterSerializer

class CustomAuthToken(ObtainAuthToken):
    def post(self, request, *args, **kwargs):
        serializer = self.serializer_class(data=request.data,
                                           context={'request': request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data['user']
        token, created = Token.objects.get_or_create(user=user)
        return Response({
            'token': token.key,
            'user_id': user.pk,
            'username': user.username
        })

# --- Social Media Feature Views ---

class UserProfileViewSet(viewsets.ModelViewSet):
    queryset = UserProfile.objects.all()
    serializer_class = UserProfileSerializer
    permission_classes = [AllowAny] # Allow anyone to view profiles

    def get_queryset(self):
        # Optimize queries by prefetching related user data
        return UserProfile.objects.select_related('user').all()

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def follow(self, request, pk=None):
        """Toggle follow status for a user profile."""
        profile_to_follow = self.get_object() # The profile being viewed/followed
        current_user = request.user          # The user making the request

        if profile_to_follow.user == current_user:
            return Response({'detail': 'You cannot follow/unfollow yourself.'}, 
                            status=status.HTTP_400_BAD_REQUEST)

        if current_user in profile_to_follow.followers.all():
            profile_to_follow.followers.remove(current_user)
            return Response({'detail': 'Unfollowed successfully.', 'followed': False}, status=status.HTTP_200_OK)
        else:
            profile_to_follow.followers.add(current_user)
            return Response({'detail': 'Followed successfully.', 'followed': True}, status=status.HTTP_200_OK)

    @action(detail=True, methods=['get'], permission_classes=[AllowAny])
    def posts(self, request, pk=None):
        """Get all posts by a specific user profile."""
        profile = self.get_object()
        posts = Post.objects.filter(author=profile.user)
        # Pass request context to serializer for `is_liked_by_user` field
        serializer = PostSerializer(posts, many=True, context={'request': request})
        return Response(serializer.data)

class PostViewSet(viewsets.ModelViewSet):
    queryset = Post.objects.all()
    serializer_class = PostSerializer
    # Allow read-only for unauthenticated, but require auth for create/update/delete
    permission_classes = [IsAuthenticatedOrReadOnly] 

    def get_queryset(self):
        # Optimize queries for the post list
        return Post.objects.select_related('author__profile').prefetch_related('likes', 'comments__author__profile').all()

    def perform_create(self, serializer):
        # Automatically set the author of the post to the current user
        serializer.save(author=self.request.user)

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def like(self, request, pk=None):
        """Toggle like status for a post."""
        post = self.get_object()
        current_user = request.user

        if current_user in post.likes.all():
            post.likes.remove(current_user)
            return Response({'detail': 'Unliked successfully.', 'liked': False}, status=status.HTTP_200_OK)
        else:
            post.likes.add(current_user)
            return Response({'detail': 'Liked successfully.', 'liked': True}, status=status.HTTP_200_OK)

class CommentViewSet(viewsets.ModelViewSet):
    queryset = Comment.objects.all()
    serializer_class = CommentSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        # Filter comments for a specific post (used with nested routing)
        post_id = self.kwargs.get('post_pk') # post_pk comes from the nested router
        if post_id:
            return Comment.objects.filter(post__id=post_id).select_related('author__profile')
        return Comment.objects.none() # Return an empty queryset if no post ID is provided

    def perform_create(self, serializer):
        # Automatically set author and associate with the correct post
        post_id = self.kwargs.get('post_pk')
        post = get_object_or_404(Post, pk=post_id)
        serializer.save(author=self.request.user, post=post)