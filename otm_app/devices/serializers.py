from os.path import exists

from rest_framework import serializers
from .models import *


class DeviceRzaSerializer(serializers.ModelSerializer):
    device_category = serializers.CharField(source='device_category.device_category', read_only=True)
    voltage_class = serializers.StringRelatedField(many=True)

    class Meta:
        model = DeviceRZA
        fields = ['id','rza_name', 'rza_name_rod', 'rza_short_name', 'rza_code', 'device_category', 'voltage_class']


class DevicePowerSerializer(serializers.ModelSerializer):

    class Meta:
        model = DevicePOWER
        fields = ['id','power_name', 'power_name_rod', 'power_short_name', 'power_mod']


class DeviceNkuSerializer(serializers.ModelSerializer):

    class Meta:
        model = DeviceNKU
        fields = ['id','nku_name', 'nku_name_rod', 'nku_short_name', 'nku_mod']


class ModRZASerializer(serializers.ModelSerializer):
    device_rza_name = serializers.CharField(source='device_rza.rza_name', read_only=True)
    full_code = serializers.SerializerMethodField()

    class Meta:
        model = ModRZA
        fields = ['id', 'mod_name', 'mod_code', 'alter_mod_code', 'SEC_mod_code', 'device_rza', 'device_rza_name', 'full_code']
        extra_kwargs = {
            'mod_name': {'required': True},
            'mod_code': {'required': True},
            'device_rza': {'required': True},
        }

    def get_full_code(self, obj):
        """Возвращает полный код в формате Бреслер-0107.{rza_code}.{mod_code}"""
        if obj.device_rza and obj.device_rza.rza_code and obj.mod_code:
            return f"Бреслер-0107.{obj.device_rza.rza_code}.{obj.mod_code}"
        return ""

    # def validate(self, data):
    #     """Проверяем уникальность mod_code для данного device_rza"""
    #     device_rza = data.get('device_rza')
    #     mod_code = data.get('mod_code')
    #
    #     if device_rza and mod_code:
    #         # Проверяем, существует ли уже такая модификация
    #         exists = ModRZA.objects.filter(
    #             device_rza=device_rza,
    #             mod_code=mod_code
    #         ).exists()
    #
    #         if exists:
    #             raise serializers.ValidationError({
    #                 'mod_code': f"Модификация с кодом '{mod_code}' уже существует для данного устройства."
    #             })
    #
    #     return data

    def validate_mod_code(self, value):
        """
        1) Обрезаем пробелы
        2) Проверяем, что непустое
        3) Проверяем длину ≤ 10
        4) Проверяем уникальность в рамках device_rza (с учётом редактирования)
        """
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Код модификации не может быть пустым.')
        if len(value) > 10:
            raise serializers.ValidationError('Код модификации не может быть длиннее 10 символов.')

        # Теперь проверим, что device_rza даже пришёл в initial_data
        device_rza_id = self.initial_data.get('device_rza')
        if not device_rza_id:
            raise serializers.ValidationError("Устройство РЗА обязательно для указания")

        # Фильтруем все ModRZA с таким же device_rza и кодом
        queryset = ModRZA.objects.filter(device_rza=device_rza_id, mod_code=value)

        # Если self.instance существует (редактирование), исключаем его из проверки
        if self.instance is not None:
            queryset = queryset.exclude(pk=self.instance.pk)

        if queryset.exists():
            raise serializers.ValidationError("Модификация с таким кодом уже существует для данного устройства")

        return value

    def validate_mod_name(self, value):
        """Валидация названия модификации"""
        if not value or not value.strip():
            raise serializers.ValidationError('Название модификации не может быть пустым.')

        return value.strip()


class ParameterFilterSerializer(serializers.ModelSerializer):
    """Сериализатор для параметров в фильтрах"""
    parameter_type_display = serializers.CharField(source='get_parameter_type_display', read_only=True)

    class Meta:
        model = Parameter
        fields = ['id', 'name', 'parameter_type', 'parameter_type_display', 'comment']


class ComponentFilterSerializer(serializers.ModelSerializer):
    """Сериализатор для компонентов в фильтрах"""
    component_type_name = serializers.CharField(source='component_type.name', read_only=True)

    class Meta:
        model = DeviceComponent
        fields = ['id', 'component_name', 'component_type_name', 'is_active']


class ComponentTypeFilterSerializer(serializers.ModelSerializer):
    """Сериализатор для типов компонентов в фильтрах"""
    components_count = serializers.SerializerMethodField()

    class Meta:
        model = ComponentType
        fields = ['id', 'name', 'components_count']

    def get_components_count(self, obj):
        # Получаем device_id из контекста
        device_id = self.context.get('device_id')
        if device_id:
            # Считаем компоненты этого типа, используемые в модификациях данного устройства
            return DeviceComponent.objects.filter(
                component_type=obj,
                mod_rza_components__mod_rza__device_rza_id=device_id
            ).distinct().count()
        return 0


class ModificationFilterSerializer(serializers.ModelSerializer):
    """Сериализатор для модификаций в результатах фильтрации"""
    device_rza_name = serializers.CharField(source='device_rza.rza_name', read_only=True)
    full_code = serializers.SerializerMethodField()
    parameters_count = serializers.SerializerMethodField()
    components_count = serializers.SerializerMethodField()

    class Meta:
        model = ModRZA
        fields = [
            'id', 'mod_name', 'mod_code', 'alter_mod_code', 'SEC_mod_code', 'device_rza', 'device_rza_name',
            'full_code', 'parameters_count', 'components_count'
        ]

    def det_full_code(self, obj):
        """Возвращает полный текст в формате Бреслер-0107.{rza_code}.{mod_code}"""
        if obj.device_rza and obj.device_rza.rza_code and obj.mod_code:
            return f"Бреслер-0107.{obj.device_rza.rza_code}.{obj.mod_code}"
        return ""

    def get_parameters_count(self, obj):
        """Количество параметров модификации"""
        return obj.mod_parameters.count()

    def get_components_count(self, obj):
        """Количество компонентов модификации"""
        return obj.mod_components.count()


class FilterDataSerializer(serializers.Serializer):
    """Сериализатор для данных фильтрации (параметры и компоненты)"""
    parameters = ParameterFilterSerializer(many=True, read_only=True)
    components_by_type = serializers.DictField(read_only=True)
    components_types = ComponentTypeFilterSerializer(many=True, read_only=True)


class ApplyFiltersSerializer(serializers.Serializer):
    """Сериализатор для применения фильтров"""
    parameter_ids = serializers.ListField(
        child=serializers.IntegerField(),
        required=False,
        allow_empty=True,
        help_text='Список ID параметров для фильтрации'
    )
    components_ids = serializers.ListField(
        child=serializers.IntegerField(),
        required=False,
        allow_empty=True,
        help_text='Список ID компонентов для фильтрации'
    )
    search = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=255,
        help_text='Поисковый запрос по названию/коду модификации'
    )
