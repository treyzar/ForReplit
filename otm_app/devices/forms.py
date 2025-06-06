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


class ModRZAParameterForm(forms.ModelForm):
    class Meta:
        model = ModRZAParameter
        fields = '__all__'

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Переопределяем, как отображается каждая инстанция ModRZA в выпадающем списке
        self.fields['mod_rza'].label_from_instance = lambda obj: (
            f"{obj.device_rza.rza_code}.{obj.mod_code}"
            if obj.device_rza else f"{obj.mod_code}"
        )


class ModRZAComponentForm(forms.ModelForm):
    class Meta:
        model = ModRZAComponent
        fields = '__all__'

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Переопределяем, как отображается каждая инстанция ModRZA в выпадающем списке
        self.fields['mod_rza'].label_from_instance = lambda obj: (
            f"{obj.device_rza.rza_code}.{obj.mod_code}"
            if obj.device_rza else f"{obj.mod_code}"
        )


