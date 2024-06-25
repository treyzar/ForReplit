from django import forms
from django.forms import widgets, ClearableFileInput
from main.models import *
from users.models import User
from django.forms.utils import ValidationError


class FileUploadForm(forms.ModelForm):
    class Meta:
        model = FileOtm
        fields = ['file_otm', 'order_number']

class OrderForm(forms.ModelForm):
    note = forms.CharField(widget=forms.Textarea, label='')
    start_date = forms.DateField(widget=widgets.DateInput(format='%Y-%m-%d', attrs={'type': 'date'}),
                                 label='Дата запуска в производство')
    ship_date = forms.DateField(widget=widgets.DateInput(format='%Y-%m-%d', attrs={'type': 'date'}),
                                label='Предполагаемая дата отгрузки')

    class Meta:
        model = Order
        fields = ['order_number','related_orders', 'tender_number', 'order_status', 'country', 'customer', 'affiliates', 'divisions',
                  'objects_order', 'equipments', 'pqs', 'works', 'contacts', 'intermediary', 'designer', 'note',
                  'manager', 'start_date', 'ship_date']

    def __init__(self, *args, **kwargs):
        super(OrderForm, self).__init__(*args, **kwargs)
        self.fields['order_number'].required = True
        for field_name in ['related_orders', 'affiliates', 'divisions', 'objects_order', 'equipments', 'pqs', 'works', 'contacts']:
            self.fields[field_name].required = False
            self.fields[field_name].queryset = self.fields[field_name].queryset.all()[
                                               :10]  # Ограничение на загружаемые записи
        self.fields['note'].required = False
        self.fields['start_date'].required = False
        self.fields['ship_date'].required = False


class OrderEditForm(forms.ModelForm):
    note = forms.CharField(widget=forms.Textarea, label=''),
    start_date = forms.DateField(widget=widgets.DateInput(format='%Y-%m-%d', attrs={'type': 'date'}),
                                 label='Дата запуска в производство')
    ship_date = forms.DateField(widget=widgets.DateInput(format='%Y-%m-%d', attrs={'type': 'date'}),
                                label='Предполагаемая дата отгрузки')

    class Meta:
        model = Order
        fields = ['order_number', 'related_orders', 'tender_number', 'order_status', 'country', 'customer', 'affiliates', 'divisions',
                  'objects_order', 'equipments', 'pqs', 'works', 'contacts', 'intermediary', 'designer', 'note',
                  'manager', 'start_date', 'ship_date']

    def __init__(self, *args, **kwargs):
        super(OrderEditForm, self).__init__(*args, **kwargs)
        self.fields['affiliates'].required = False
        self.fields['divisions'].required = False
        self.fields['objects_order'].required = False
        self.fields['equipments'].required = False
        self.fields['pqs'].required = False
        self.fields['works'].required = False
        self.fields['contacts'].required = False
        self.fields['note'].required = False
        self.fields['start_date'].required = False
        self.fields['ship_date'].required = False


class TerminalInOrderForm(forms.ModelForm):
    quantity_terminal = forms.IntegerField(label='Количество терминалов', min_value=1, required=True)

    class Meta:
        model = TerminalInOrder
        fields = ['device_type', 'terminal', 'terminal_mod', 'price_per_terminal']

    def __init__(self, *args, **kwargs):
        super(TerminalInOrderForm, self).__init__(*args, **kwargs)
        self.fields['terminal_mod'].label = 'Модификация'
        self.fields['price_per_terminal'].label = 'Цена за единицу'

    #   self.fields['terminal_in_object'].label = 'Выберите объект'

    #    if order is not None:
    #        objects_order = order.objects_order.all()
    #        self.fields['terminal_in_object'].queryset = objects_order
    #
    # def save(self, commit=True):
    #     instance = super(TerminalInOrderForm, self).save(commit=False)
    #     selected_object = self.cleaned_data.get('terminal_in_object')
    #     instance.terminal_in_object = selected_object
    #     if commit:
    #         instance.save()
    #     return instance


class CabinetInOrderForm(forms.ModelForm):
    quantity_cabinet = forms.IntegerField(label='Количество шкафов', min_value=1)

    class Meta:
        model = CabinetInOrder
        fields = ['device_type', 'price_per_cabinet']

    def __init__(self, *args, **kwargs):
        super(CabinetInOrderForm, self).__init__(*args, **kwargs)
        self.fields['price_per_cabinet'].label = 'Цена за единицу'


class PanelInOrderForm(forms.ModelForm):
    quantity_panel = forms.IntegerField(label='Количество панелей', min_value=1)

    class Meta:
        model = PanelInOrder
        fields = ['device_type', 'price_per_panel']

    def __init__(self, *args, **kwargs):
        super(PanelInOrderForm, self).__init__(*args, **kwargs)
        self.fields['price_per_panel'].label = 'Цена за единицу'


class PowerDeviceInOrderForm(forms.ModelForm):
    quantity_power_device = forms.IntegerField(label='Количество', min_value=1)

    class Meta:
        model = PowerDeviceInOrder
        fields = ['order_number', 'power_device_number', 'power_device', 'price_per_power', 'engineer']


class NkuInOrderForm(forms.ModelForm):
    quantity_nku = forms.IntegerField(label='Количество', min_value=1)

    class Meta:
        model = NkuInOrder
        fields = ['order_number', 'nku_number', 'nku', 'price_per_nku']


class InbresInOrderForm(forms.ModelForm):
    quantity_inbres = forms.IntegerField(label='Количество', min_value=1)

    class Meta:
        model = InbresInOrder
        fields = ['order_number', 'inbres_number', 'inbres', 'price_per_inbres']


class RelatedDeviceInOrderForm(forms.ModelForm):
    quantity_related_device = forms.IntegerField(label='Количество', min_value=1)

    class Meta:
        model = RelatedDeviceInOrder
        fields = ['order_number', 'related_device_number', 'related_device', 'price_per_related']


class SoftInOrderForm(forms.ModelForm):
    quantity_soft = forms.IntegerField(label='Количество', min_value=1)

    class Meta:
        model = SoftInOrder
        fields = ['order_number', 'soft_number', 'soft', 'price_per_soft']


class ZipTerminalInOrderForm(forms.ModelForm):
    quantity_zip_terminal = forms.IntegerField(label='Количество', min_value=1)

    class Meta:
        model = ZipTerminalInOrder
        fields = ['order_number', 'zip_terminal_number', 'zip_terminal', 'price_per_zipter']


class ZipCabinetInOrderForm(forms.ModelForm):
    quantity_zip_cabinet = forms.IntegerField(label='Количество', min_value=1)

    class Meta:
        model = ZipCabinetInOrder
        fields = ['order_number', 'zip_cabinet_number', 'zip_cabinet', 'price_per_zipcab']


class OtherDeviceInOrderForm(forms.ModelForm):
    quantity_other_device = forms.IntegerField(label='Количество', min_value=1)

    class Meta:
        model = OtherDeviceInOrder
        fields = ['order_number', 'other_device_number', 'other_device', 'price_per_other']

# class OrderFormDemo(forms.ModelForm):
#
#     statuses_a = [
#         ('N', "Новый"),
#         ('P', "Производство"),
#         ('C', "Выполнен"),
#         ('T', "Отгружен"),
#         ('A', "Архив")
#     ]
#
#     class Meta:
#         model = Order
#         fields = ['order_number', 'tender_number', 'order_status', 'country', 'customer', 'affiliates', 'divisions',
#                   'objects_order', 'equipments', 'pqs', 'works', 'contacts', 'intermediary', 'designer', 'note']
#
#     order_number = forms.IntegerField()
#     tender_number = forms.IntegerField()
#     order_status = forms.ChoiceField(choices=statuses_a)
#     country = forms.ModelChoiceField(queryset=Country.objects.all(), widget=forms.TextInput(
#         attrs={
#             'class': 'basicAutoComplete',
#             'data-url': 'country_autocomplete/'
#         }))
#     customer = forms.ModelChoiceField(queryset=None, widget=forms.TextInput(
#         attrs={
#             'class': 'basicAutoComplete',
#             'data-url': 'customer_autocomplete/'
#         }))
#
#     affiliates = forms.ModelMultipleChoiceField(queryset=Affiliate.objects.all())
#     divisions = forms.ModelMultipleChoiceField(queryset=Division.objects.all())
#     objects_order = forms.ModelMultipleChoiceField(queryset=Object.objects.all())
#     equipments = forms.ModelMultipleChoiceField(queryset=Equipment.objects.all())
#     pqs = forms.ModelMultipleChoiceField(queryset=PQ.objects.all())
#     works = forms.ModelMultipleChoiceField(queryset=TypeOfWork.objects.all())
#     contacts = forms.ModelMultipleChoiceField(queryset=Contact.objects.all())
#     intermediary = forms.ModelChoiceField(queryset=Intermediary.objects.all())
#     designer = forms.ModelChoiceField(queryset=Designer.objects.all())
#     note = forms.CharField(widget=forms.Textarea)
#
#     def __init__(self, *args, **kwargs):
#         super().__init__(*args, **kwargs)
#         self.fields['customer'].queryset = Customer.objects.none()
#
#         if 'country' in self.data:
#             try:
#                 country_id = int(self.data.get('country'))
#                 self.fields['customer'].queryset = Customer.objects.filter(country_id=country_id).order_by('customer')
#             except (ValueError, TypeError):
#                 pass  # invalid input from the client; ignore and fallback to empty City queryset
#         elif self.instance.pk:
#             self.fields['customer'].queryset = self.instance.country.customer_set.order_by('customer')
