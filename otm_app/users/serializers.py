from rest_framework import serializers
from rest_framework.serializers import ModelSerializer
from django.contrib.auth import get_user_model

User = get_user_model()


class UserSerializer(ModelSerializer):
    num_documents = serializers.IntegerField(read_only=True)

    class Meta:
        model = User
        fields = '__all__'
