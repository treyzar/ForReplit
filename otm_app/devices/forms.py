from django import forms
from .models import *


class DeviceForm(forms.ModelForm):

    class Meta:
        model = DeviceRZA
        fields = '__all__'


class DeviceTypeForm(forms.ModelForm):
    device_type = forms.ModelChoiceField(queryset=DeviceType.objects.all(), empty_label='Выберите тип устройства...',
                                         label='', initial=None)

    class Meta:
        model = DeviceType
        fields = ['device_type']


