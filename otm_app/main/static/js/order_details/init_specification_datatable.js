$(document).ready(function () {
    const DatatableLang = document.getElementById('orderDetailDeviceDatatableLang').getAttribute('data-url');
    
    $('#сommercial_table').DataTable({
            ajax: {
                    url: 'specification_data',
                    type: 'GET',
                    data: function (d) {
                        d.page = (d.start / d.length) + 1;
                        d.length = d.length;
                    }
                },
                columns: [
                    {
                        data: null,
                        render: function (data, type, row) {
                            return '<div style="text-align: center;"><input type="checkbox" class="specification-device-checkbox" data-id="' + row.id + '"></div>';
                        },
                        orderable: false
                    },
                    {data: 'id'},
                    {data: 'full_name'},
                    {data: 'cabinet_count'},
                    {data: 'price_per_cabinet'},
                    {data: 'total_price'},
                    {
                        data: null,
                        render: function (data, type, row) {
                            return '<div style="text-align: center;"> <button class="btn btn-sm btn-outline-dark text-center me-2 edit-specification-device-btn" data-id="' + row.id + '" title="Редактировать"><i class="fas fa-edit"></i></button>' +
                                '<button class="btn btn-sm btn-outline-dark text-center delete-specification-device-btn" data-id="' + row.id + '" title="Удалить"><i class="fas fa-trash-alt"></i></button></div>';
                        }
                    }
                ],
            order: [],
            autoWidth: false,
            select: true,
            dom: 'lBfrtip',
            buttons: [
                {
                    extend: 'pdf',
                    text: '<i class="fas fa-file-pdf"></i>',
                    className: 'btn btn-secondary',
                    titleAttr: 'Pdf',
                    exportOptions: {
                        columns: [0, 1, 2, 3]
                    }
                },
                {
                    extend: 'copy',
                    text: '<i class="fas fa-clone"></i>',
                    className: 'btn btn-secondary',
                    titleAttr: 'Copy',
                    exportOptions: {
                        columns: [0, 1, 2, 3]
                    }
                },
                {
                    extend: 'excel',
                    charset: 'UTF-16LE',
                    bom: true,
                    text: '<i class="fas fa-file-excel"></i>',
                    className: 'btn btn-secondary',
                    titleAttr: 'Excel',
                    exportOptions: {
                        columns: [0, 1, 2, 3],
                        format: {
                            body: function (data, row, column, node) {
                                data = $('<p>' + data + '</p>').text();
                                return $.isNumeric(data.replace(',', '.')) ? data.replace(',', '.') : data;
                            }
                        }
                    }
                }
            ],
            "aLengthMenu": [[10, 15, 25, 50, -1], [10, 15, 25, 50, "Все"]],
            "iDisplayLength": 10,
            language: {
                url: DatatableLang,
            },
        }
    );
});