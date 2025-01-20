$(document).ready(function () {
    const DatatableLang = document.getElementById('orderDetailDeviceDatatableLang').getAttribute('data-url');
    
    $('#сommercial_table').DataTable({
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