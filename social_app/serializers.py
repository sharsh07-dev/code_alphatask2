# social_app/serializers.py
from rest_framework import serializers
from django.contrib.auth.models import User
from .models import UserProfile, Post, Comment

class UserSerializer(serializers.ModelSerializer):
    # We need to get the profile ID for the frontend
    profile = serializers.PrimaryKeyRelatedField(read_only=True)
    
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'profile']

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, style={'input_type': 'password'})
    password2 = serializers.CharField(write_only=True, required=True, style={'input_type': 'password'})

    class Meta:
        model = User
        fields = ['username', 'email', 'password', 'password2']
        extra_kwargs = {'password': {'write_only': True}}

    def validate(self, attrs):
        if attrs['password'] != attrs['password2']:
            raise serializers.ValidationError({"password": "Password fields didn't match."})
        return attrs

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            password=validated_data['password']
        )
        # Automatically create a UserProfile when a User is created
        UserProfile.objects.create(user=user)
        return user

class CommentSerializer(serializers.ModelSerializer):
    author = UserSerializer(read_only=True)
    
    class Meta:
        model = Comment
        fields = ['id', 'post', 'author', 'content', 'created_at']
        read_only_fields = ['author', 'created_at']

class PostSerializer(serializers.ModelSerializer):
    author = UserSerializer(read_only=True) # Nest author details
    comments_count = serializers.SerializerMethodField()
    likes_count = serializers.SerializerMethodField()
    is_liked_by_user = serializers.SerializerMethodField()
    comments = CommentSerializer(many=True, read_only=True) # Nest comments

    class Meta:
        model = Post
        fields = ['id', 'author', 'content', 'image', 'created_at', 
                  'likes_count', 'comments_count', 'is_liked_by_user', 'comments']
        read_only_fields = ['author', 'created_at']

    def get_comments_count(self, obj):
        return obj.comments.count()

    def get_likes_count(self, obj):
        return obj.likes.count()

    def get_is_liked_by_user(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return request.user in obj.likes.all()
        return False

class UserProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True) # Nest user details
    followers_count = serializers.SerializerMethodField()
    following_count = serializers.SerializerMethodField()
    posts_count = serializers.SerializerMethodField()
    is_followed_by_user = serializers.SerializerMethodField()

    class Meta:
        model = UserProfile
        fields = ['id', 'user', 'bio', 'profile_picture', 
                  'followers_count', 'following_count', 'posts_count', 'is_followed_by_user']
        read_only_fields = ['followers']

    def get_followers_count(self, obj):
        return obj.followers.count()

    def get_following_count(self, obj):
        # Count how many profiles the user (obj.user) is following
        return UserProfile.objects.filter(followers=obj.user).count()

    def get_posts_count(self, obj):
        return obj.user.posts.count() # Use related_name 'posts'

    def get_is_followed_by_user(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            # Check if the request.user is in this profile's followers list
            return request.user in obj.followers.all()
        return False