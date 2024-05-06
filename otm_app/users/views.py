from django.contrib.auth import authenticate, login
from django.views import View
from django.urls import reverse_lazy
from django.contrib.auth.models import Group
from django.shortcuts import render, redirect
from django.contrib.auth.decorators import login_required
from rest_framework.decorators import api_view
from rest_framework.request import Request
from rest_framework.response import Response

from .forms import CustomUserCreationForm
from .serializers import UserSerializer


@api_view(['GET'])
def user(request):
    try:
        if request.user.is_authenticated:
            data = UserSerializer(request.user).data
            return Response({'data': data})
        else:
            return Response({'error': 'User is not logged in'}, status=401)
    except Exception as e:
        return Response({'error': str(e)}, status=500)


class Register(View):
    form_class = CustomUserCreationForm
    success_url = reverse_lazy('/')
    template_name = 'registration/register.html'

    def get(self, request):
        context = {
            'form': CustomUserCreationForm()
        }
        return render(request, self.template_name, context)

    def post(self, request):
        form = CustomUserCreationForm(request.POST)

        if form.is_valid():
            user = form.save()
            user.save()
            username = form.cleaned_data.get('username')
            password = form.cleaned_data.get('password1')
            #user_group = Group.objects.get(name=form.cleaned_data['groups'])
            #user.groups.add(user_group)
            custom_user = authenticate(username=username, password=password)
            login(request, custom_user)
            return redirect('home')
        context = {
            'form': form
        }
        return render(request, self.template_name, context)


@login_required
def account(request):
    return render(request, 'registration/account.html')
