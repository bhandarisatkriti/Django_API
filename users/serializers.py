from rest_framework.serializers import ModelSerializer
from django.contrib.auth.models import User
from rest_framework import serializers

class UserRegisterSerializer(ModelSerializer):
	class Meta:
		model=User
		fields=['username','email','password']
	
	def save(self,**kwargs):
		password=self.validated_data['password']
		user=super().save(**kwargs)
		user.set_password(password)
		user.save()
		return user

class UserLoginSerializer(serializers.Serializer):
    username=serializers.CharField()
    password=serializers.CharField(write_only=True)