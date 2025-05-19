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
    start_date = forms.DateField(widget=widgets.DateInput(format='%d-%m-%Y', attrs={'type': 'date'}),
                                 label='Дата запуска в производство')
    ship_date = forms.DateField(widget=widgets.DateInput(format='%d-%m-%Y', attrs={'type': 'date'}),
                                label='Предполагаемая дата отгрузки')

    class Meta:
        model = Order
        fields = ['order_number','related_orders', 'tender_number', 'order_status', 'country', 'customer', 'affiliates', 'divisions',
                  'objects_order', 'equipments', 'pqs', 'works', 'contacts', 'intermediary', 'designer', 'note',
                  'manager', 'start_date', 'ship_date']

    def __init__(self, *args, **kwargs):
        super(OrderForm, self).__init__(*args, **kwargs)
        self.fields['order_number'].required = True
        for field_name in ['related_orders', 'affiliates', 'divisions', 'objects_order', 'equipments', 'pqs', 'works',
                           'contacts', 'designer']:
            self.fields[field_name].required = False
            self.fields[field_name].choices = []
        self.fields['note'].required = False
        self.fields['start_date'].required = False
        self.fields['ship_date'].required = False

    def save(self, commit=True):
        # Сохраняем заказ
        order = super().save(commit=commit)

        # Очищаем текущие связи, если они существуют
        OrderPQ.objects.filter(order=order).delete()

        # Перебираем участников запроса и добавляем их в промежуточную модель с индексами
        if self.cleaned_data.get('pqs'):
            for index, pq in enumerate(self.cleaned_data['pqs'], start=1):
                OrderPQ.objects.create(order=order, pq=pq, order_index=index)

        return order


class OrderEditForm(forms.ModelForm):
    note = forms.CharField(widget=forms.Textarea, label=''),
    start_date = forms.DateField(widget=widgets.DateInput(format='%d-%m-%Y', attrs={'type': 'date'}),
                                 label='Дата запуска в производство')
    ship_date = forms.DateField(widget=widgets.DateInput(format='%d-%m-%Y', attrs={'type': 'date'}),
                                label='Предполагаемая дата отгрузки')

    class Meta:
        model = Order
        fields = ['related_orders', 'tender_number', 'order_status', 'country', 'customer', 'affiliates', 'divisions',
                  'objects_order', 'equipments', 'pqs', 'works', 'contacts', 'designer', 'note',
                  'manager', 'start_date', 'ship_date']

    def __init__(self, *args, **kwargs):
        super(OrderEditForm, self).__init__(*args, **kwargs)
        for field_name in ['related_orders', 'affiliates', 'divisions', 'objects_order', 'equipments', 'pqs', 'works',
                           'contacts']:
            self.fields[field_name].required = False
        self.fields['note'].required = False
        self.fields['start_date'].required = False
        self.fields['ship_date'].required = False

    def save(self, commit=True):
        # Получаем заказ, который редактируется (если это редактирование)
        order = self.instance

        # Получаем текущие связи участников запроса с заказом (до сохранения формы)
        existing_order_pqs = OrderPQ.objects.filter(order=order)

        # Определяем текущий максимальный индекс
        max_index = existing_order_pqs.aggregate(models.Max('order_index'))['order_index__max'] or 0
        print("Максимальный индекс до изменений:", max_index)

        # Создаем множество ID существующих участников
        existing_pq_ids = set(existing_order_pqs.values_list('pq_id', flat=True))
        print("Существующие участники запроса до сохранения формы:", existing_pq_ids)

        # Получаем список участников из формы
        new_pqs = self.cleaned_data.get('pqs', [])
        new_pq_ids = {pq.id for pq in new_pqs}
        print("Участники запроса из формы:", new_pq_ids)

        # Добавляем новых участников, которых еще нет в базе
        for pq in new_pqs:
            if pq.id not in existing_pq_ids:
                max_index += 1
                print(f"Добавляем нового участника {pq.id} с индексом {max_index}")
                OrderPQ.objects.create(order=order, pq=pq, order_index=max_index)

        # Удаляем записи, которых нет в новом списке
        for opq in existing_order_pqs:
            if opq.pq.id not in new_pq_ids:
                print(f"Удаляем участника {opq.pq.id}")
                opq.delete()

        # Сохраняем заказ
        order = super().save(commit=commit)
        return order


class IntermediaryForm(forms.ModelForm):
    class Meta:
        model = Order
        fields = ['intermediary',]

    def __init__(self, *args, **kwargs):
        super(IntermediaryForm, self).__init__(*args, **kwargs)
        self.fields['intermediary'].required = False
        self.fields['intermediary'].label = False


class PqForm(forms.ModelForm):
    class Meta:
        model = PQ
        fields = ['pq',]
        widgets = {
            'pq': forms.Select(attrs={'class': 'form-select'}),
        }

    def __init__(self, *args, **kwargs):
        super(PqForm, self).__init__(*args, **kwargs)
        self.fields['pq'].required = False
        self.fields['pq'].label = False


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
