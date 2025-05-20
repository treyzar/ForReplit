from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.views.decorators.csrf import csrf_exempt
from django.conf.urls.static import static

urlpatterns = [
    path('admin/', admin.site.urls),
    path('', include('main.urls')),
    path('users/', include('users.urls')),
    path('devices/', include('devices.urls')),
    path('edo/', include('edo.urls')),

]

# if settings.DEBUG:
#     import debug_toolbar
#     import mimetypes
#
#     mimetypes.add_type("application/javascript", ".js", True)
#     urlpatterns = [
#         path('__debug__/', include(debug_toolbar.urls)),
#     ] + urlpatterns

#urlpatterns += [path('silk/', include('silk.urls', namespace='silk'))]

urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
