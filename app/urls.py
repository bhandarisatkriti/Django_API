from django.urls import path

from app.views import ProductDetailView, ProductListView, edit_product, homepage, product_create, product_list,delete_product

urlpatterns = [
    path("", homepage, name="homepage"),    
    path("products/", product_list, name="product-list"),
    path("products/create/", product_create, name="product-create"),
    path("products/edit/<int:id>/",edit_product, name="edit-product"),
    path("products/delete/<int:id>/", delete_product, name="delete-product"),

    #CBV
    path("products/cbv/", ProductListView.as_view(), name="product-list-cbv"),
    path("products/cbv/<int:id>/", ProductDetailView.as_view(), name="product-detail-cbv"),
]