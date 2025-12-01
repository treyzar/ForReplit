# users/serializers.py
from django.contrib.auth import get_user_model
from rest_framework import serializers
from rest_framework.validators import UniqueValidator

from main.models import Contract, Order

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = (
            'id', 'username', 'email', 'first_name', 'last_name', 'third_name',
            'gender', 'birth_date', 'phone', 'extension_number',
            'post_job', 'departament', 'company', 'is_staff'
        )
        read_only_fields = ('id',)


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = (
            'username', 'email', 'password', 'password_confirm',
            'first_name', 'last_name', 'gender', 'birth_date', 'third_name','post_job', 'departament', 'company',
        )
        extra_kwargs = {
            'email': {'required': True, 'validators': [UniqueValidator(queryset=User.objects.all())]},
        }

    def validate(self, data):
        if data['password'] != data['password_confirm']:
            raise serializers.ValidationError("Пароли не совпадают.")
        return data

    def create(self, validated_data):
        validated_data.pop('password_confirm')
        user = User.objects.create_user(**validated_data)
        return user

class OrderSerializer(serializers.ModelSerializer):
    class Meta:
        model = Order
        fields = '__all__'  # или перечислите нужные поля


class ContractSerializer(serializers.ModelSerializer):
    class Meta:
        model = Contract
        fields = '__all__'


class SalesDataSerializer(serializers.Serializer):
    month = serializers.CharField()
    total = serializers.IntegerField()


class CalendarOrderSerializer(serializers.Serializer):
    date = serializers.DateField()
    count = serializers.IntegerField()


class OrderNumberSerializer(serializers.Serializer):
    order_number = serializers.CharField()