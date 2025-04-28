document.addEventListener('DOMContentLoaded', function () {
    
    // --- Configuration & State ---
    const API_URLS = {
        tcos: '/api/tcos/',
        participants: '/api/participants/',
        orders: '/api/orders/',
        specifications: '/api/specifications/',
        specDevices: (id) => `/api/specifications/${id}/devices/`,
        typicalSchemes: '/api/typical-schemes/',
        schemeDevices: (id) => `/api/typical-schemes/${id}/devices/`,
        createSpecification: '/api/create-specification/',
        deviceTypes: '/api/get_device_types/',
        deviceRza: '/api/get_device_rza/',
        modRza: '/api/get_mod_rza/',
        parameters: '/api/get_parameter_to_spec/',
        workTypes: '/get_tco_works/' // Note: URL seems different, confirm if correct
    };
    
    let cachedSpecifications = [];
    let cachedSchemes = [];
    let selectedSpecificationId = null;
    let selectedSchemeId = null;
    let currentOrderNumber = null; // Store order number from URL
    let nextItemId = 1; // Simple counter for unique item IDs within the modal session
    
    // --- Initialization ---
    
    // Get order number from URL path (e.g., /orders/12345/...)
    const pathSegments = window.location.pathname.split('/').filter(segment => segment !== '');
    if (pathSegments.length > 1 && pathSegments[0] === 'orders') { // Adjust based on your URL structure
        currentOrderNumber = pathSegments[1];
        // TODO: Potentially pre-select this order in the filter if the API supports lookup by number
    }
    
    // Initialize Select2 components
    initAllSelect2();
    
    // Attach event listeners
    attachEventListeners();
    
    // Trigger initial state setup when the main modal is shown
    const mainModalEl = document.getElementById('addNewSpecificationToTCOModal');
    if (mainModalEl) {
        mainModalEl.addEventListener('show.bs.modal', setupInitialModalState);
    } else {
        console.error("Main modal element #addNewSpecificationToTCOModal not found.");
    }
    
    
    // --- Select2 Initialization ---
    
    // Initializes Select2 with AJAX data loading
    function initSelect2WithAjax(selector, url, placeholder, parentSelector = null, minimumInputLength = 0) {
        const $element = $(selector);
        let $dropdownParent;
        
        // Determine the dropdown parent element
        if (parentSelector) {
            // If a specific parent selector is provided, use it.
            // Ensure it's a jQuery object.
            $dropdownParent = (parentSelector instanceof jQuery) ? parentSelector : $(parentSelector);
        } else {
            // Otherwise, default to the element's direct parent.
            $dropdownParent = $element.parent();
        }
        
        // Fallback if parent is not found or invalid
        if (!$dropdownParent || !$dropdownParent.length) {
            console.warn(`Select2: Parent not found or invalid for ${selector}. Using document body as fallback.`);
            $dropdownParent = $(document.body);
        }
        
        // Ensure existing Select2 instance is destroyed before re-initializing
        if ($element.hasClass('select2-hidden-accessible')) {
            try {
                $element.select2('destroy');
            } catch (e) {
                console.warn(`Error destroying Select2 for ${selector}:`, e);
            }
        }
        
        // Initialize Select2
        return $element.select2({
            placeholder: placeholder,
            allowClear: true,
            theme: 'bootstrap-5',
            width: "100%",
            dropdownParent: $dropdownParent, // Attach dropdown to calculated parent
            minimumInputLength: minimumInputLength,
            ajax: {
                url: url,
                dataType: 'json',
                delay: 250,
                data: function (params) {
                    // Parameters for the AJAX request
                    return {
                        search: params.term,
                        q: params.term,
                        page: params.page || 1
                    };
                },
                processResults: function (data, params) {
                    // Process the returned data for Select2 format
                    params.page = params.page || 1;
                    let results = [];
                    // Adapt to different potential API response structures
                    const items = Array.isArray(data) ? data : (data.results || []);
                    results = $.map(items, function (item) {
                        const id = item.id || item.pk;
                        // Try various common text properties from API response
                        const text = item.text || item.name || item.order_number || item.rza_code || item.mod_code || item.TypeOfWork || item.parameter_name;
                        return {id: id, text: text ? String(text) : id}; // Ensure text is a string
                    });
                    
                    // Handle pagination if present in the response
                    const more = data.pagination ? data.pagination.more : false;
                    return {
                        results: results,
                        pagination: {more: more}
                    };
                },
                cache: true // Cache AJAX results
            }
        });
    }
    
    // Initializes a basic Select2 (no AJAX)
    function initSelect2Basic(selector, placeholder, parentSelector = null) {
        const $element = $(selector);
        let $dropdownParent;
        
        // Determine dropdown parent (similar logic as AJAX version)
        if (parentSelector) {
            $dropdownParent = (parentSelector instanceof jQuery) ? parentSelector : $(parentSelector);
        } else {
            $dropdownParent = $element.parent();
        }
        
        if (!$dropdownParent || !$dropdownParent.length) {
            console.warn(`Select2: Parent not found or invalid for ${selector}. Using document body as fallback.`);
            $dropdownParent = $(document.body);
        }
        
        // Destroy existing instance
        if ($element.hasClass('select2-hidden-accessible')) {
            try {
                $element.select2('destroy');
            } catch (e) {
                console.warn(`Error destroying Select2 for ${selector}:`, e);
            }
        }
        
        // Initialize basic Select2
        return $element.select2({
            placeholder: placeholder,
            allowClear: true,
            theme: 'bootstrap-5',
            width: "100%",
            dropdownParent: $dropdownParent // Attach to calculated parent
        });
    }
    
    // Central function to initialize all Select2 instances on page load
    function initAllSelect2() {
        // Filters in the main modal (left panel) - parent specified
        initSelect2WithAjax('#tcoFilter', API_URLS.tcos, 'Все ТКП', '#existing-spec-filters');
        initSelect2WithAjax('#participantFilter', API_URLS.participants, 'Все участники', '#existing-spec-filters');
        initSelect2WithAjax('#orderFilter', API_URLS.orders, 'Все заказы', '#existing-spec-filters');
        
        // Select2 instances inside the "Add Device" modal - parent defaults to element.parent()
        initSelect2WithAjax('#terminalRzaCode', API_URLS.deviceRza, 'Выберите код...');
        initSelect2Basic('#terminalModCode', 'Выберите модификацию...');
        
        // Select2 instances inside the "Add Option" modal - parent defaults to element.parent()
        initSelect2WithAjax('#functionalOptionSelect', API_URLS.parameters, 'Выберите параметр...', null, 1);
        initSelect2WithAjax('#workOptionSelect', API_URLS.workTypes, 'Выберите тип работ...');
        
        // Event listener for adding new cabinet terminals - initializes Select2 for the new entry
        $('#addCabinetTerminal').on('click', function () {
            const newEntry = $('#cabinetTerminalsContainer .cabinet-terminal-entry:last-child');
            if (newEntry.length) {
                // Initialize Select2 for the new entry, let parent default to element.parent()
                initSelect2ForCabinetTerminalEntry(newEntry);
            }
        });
    }
    
    // Initializes Select2 specifically for a cabinet terminal entry (original or cloned)
    // Uses default parent logic (element.parent()) by not passing parentSelector override
    function initSelect2ForCabinetTerminalEntry(entrySelector) {
        const $entry = $(entrySelector); // Get the specific entry container (jQuery object)
        
        const $rzaSelect = $entry.find('.cabinetTerminalRzaCode');
        const $modSelect = $entry.find('.cabinetTerminalModCode');
        
        // Initialize RZA code Select2, let parent default
        initSelect2WithAjax($rzaSelect, API_URLS.deviceRza, 'Выберите код...');
        
        // Initialize Mod code Select2, let parent default
        initSelect2Basic($modSelect, 'Выберите модификацию...');
        
        // Setup dependency: when RZA code changes, update Mod code options
        // Use namespacing '.modCodeDependency' to avoid duplicate event handlers
        $rzaSelect.off('change.modCodeDependency').on('change.modCodeDependency', function () {
            const terminalId = $(this).val();
            updateModCodeOptions($modSelect, terminalId); // Update the corresponding mod code select
        });
    }
    
    
    // --- Event Listeners ---
    
    function attachEventListeners() {
        // Tab switching in the left panel
        document.querySelectorAll('.spec-option').forEach(button => {
            button.addEventListener('click', handleTabSwitch);
        });
        
        // Filter input changes
        $('#tcoFilter, #participantFilter, #orderFilter').on('change', filterSpecifications);
        $('#schemeSearch').on('input', filterSchemes);
        
        // Delegated click handlers for selecting existing spec or scheme
        $('#existingSpecificationsTable').on('click', '.select-specification', handleSelectExistingSpec);
        $('#typicalSchemesTable').on('click', '.select-scheme', handleSelectScheme);
        
        // Button to create the final specification
        $('#createSpecification').on('click', createSpecification);
        
        // Delegated input/change handlers for the main calculation table
        $('#calculationBody').on('input change', '.price-input, .discount-input, .device-quantity-input', handleCalculationInputChange);
        // Delegated click handlers for removing rows in the main calculation table
        $('#calculationBody').on('click', '.remove-row', handleRemoveMainRow);
        $('#calculationBody').on('click', '.remove-sub-row', handleRemoveSubRow);
        // Button to clear the entire calculation table
        $('.clear-calculation').on('click', clearCalculationTable);
        
        // Delegated input/change handlers for the separate options table
        $('#calculationBodyOption').on('input change', '.price-input, .quantity-input', handleOptionsInputChange);
        // Delegated click handler for removing rows in the separate options table
        $('#calculationBodyOption').on('click', '.remove-option-row', handleRemoveOptionRow);
        // Button to clear the separate options table
        $('.clear-options').on('click', clearOptionsTable);
        
        
        // Buttons to open "Add Device" and "Add Option" modals
        $('#addDeviceButton').on('click', () => {
            resetAddDeviceModal(); // Reset modal state before showing
            const addDeviceModal = new bootstrap.Modal(document.getElementById('addDeviceModal'));
            loadDeviceTypes(); // Load device types into the select dropdown
            addDeviceModal.show();
        });
        $('#addOptionButton').on('click', () => {
            resetAddOptionModal(); // Reset modal state before showing
            const addOptionModal = new bootstrap.Modal(document.getElementById('addOptionModal'));
            addOptionModal.show();
        });
        
        // --- Event Listeners for "Add Device" Modal ---
        $('#deviceTypeSelect').on('change', handleDeviceTypeChange); // When device type changes
        $('#addCabinetTerminal').on('click', addCabinetTerminalEntry); // Add another terminal to cabinet
        $('#cabinetTerminalsContainer').on('click', '.remove-cabinet-terminal', removeCabinetTerminalEntry); // Remove terminal from cabinet
        $('#saveDevice').on('click', saveDevice); // Save the device being added
        // Setup dependency for the Terminal form (not cabinet)
        $('#terminalRzaCode').on('change', function () {
            const terminalId = $(this).val();
            updateModCodeOptions($('#terminalModCode'), terminalId);
        });
        
        // --- Event Listeners for "Add Option" Modal ---
        $('#optionTypeSelect').on('change', handleOptionTypeChange); // When option type changes
        $('#saveOption').on('click', saveOption); // Save the option being added
    }
    
    // --- Event Handlers ---
    
    // Handles switching between tabs (Existing Spec, Scheme, New)
    function handleTabSwitch() {
        // Update active class on tabs
        document.querySelectorAll('.spec-option').forEach(btn => btn.classList.remove('active'));
        this.classList.add('active');
        
        // Reset global state and UI elements
        selectedSpecificationId = null;
        selectedSchemeId = null;
        $('#specNameContainer').hide();
        $('#createSpecification').prop('disabled', true);
        resetCalculationTable(); // Clear calculation table on tab switch
        resetOptionsTable(); // Clear separate options table
        
        // Hide all content panels and filter sections first
        document.querySelectorAll('.spec-panel').forEach(panel => panel.style.display = 'none');
        document.querySelectorAll('.spec-filters').forEach(filter => filter.style.display = 'none');
        
        // Show the correct panel and filters based on the selected tab
        const option = this.getAttribute('data-option');
        if (option === 'existing') {
            $('#existing-spec-panel').show();
            $('#existing-spec-filters').show();
            loadSpecifications(); // Load specifications for this tab
        } else if (option === 'scheme') {
            $('#scheme-spec-panel').show();
            $('#scheme-spec-filters').show();
            loadTypicalSchemes(); // Load schemes for this tab
        } else if (option === 'new') {
            $('#new-spec-panel').show();
            // No filters needed for 'new'
            $('#specNameContainer').show(); // Show name input immediately
            $('#createSpecification').prop('disabled', false); // Enable create button
            // Ensure tables are empty (already done by reset calls above)
        }
    }
    
    // Handles clicking the "Выбрать" button for an existing specification
    async function handleSelectExistingSpec(event) {
        const button = event.currentTarget;
        // Confirm if overwriting existing calculation data
        if (!(await confirmOverride('Выбор существующей спецификации перезапишет текущий расчет. Продолжить?'))) return;
        
        selectedSpecificationId = button.getAttribute('data-spec-id');
        selectedSchemeId = null; // Clear scheme selection
        
        // Update UI: highlight selected row and button
        $('#existingSpecificationsTable tbody tr').removeClass('table-primary');
        $('#existingSpecificationsTable .select-specification').removeClass('active'); // Deactivate others
        $(button).closest('tr').addClass('table-primary');
        $(button).addClass('active'); // Activate clicked one
        
        // Prepare name input and enable create button
        const selectedSpec = cachedSpecifications.find(spec => spec.id == selectedSpecificationId);
        $('#newSpecificationName').val(selectedSpec ? `Копия ${selectedSpec.name}` : '');
        $('#specNameContainer').show();
        $('#createSpecification').prop('disabled', false);
        
        // Fetch and display devices in the calculation table
        loadDevicesForCalculation(API_URLS.specDevices(selectedSpecificationId));
    }
    
    // Handles clicking the "Выбрать" button for a typical scheme
    async function handleSelectScheme(event) {
        const button = event.currentTarget;
        // Confirm overwrite
        if (!(await confirmOverride('Выбор типовой схемы перезапишет текущий расчет. Продолжить?'))) return;
        
        selectedSchemeId = button.getAttribute('data-scheme-id');
        selectedSpecificationId = null; // Clear spec selection
        
        // Update UI: highlight selected row and button
        $('#typicalSchemesTable tbody tr').removeClass('table-primary');
        $('#typicalSchemesTable .select-scheme').removeClass('active'); // Deactivate others
        $(button).closest('tr').addClass('table-primary');
        $(button).addClass('active'); // Activate clicked one
        
        // Prepare name input and enable create button
        const selectedScheme = cachedSchemes.find(scheme => scheme.id == selectedSchemeId);
        $('#newSpecificationName').val(selectedScheme ? `Спецификация по схеме ${selectedScheme.name}` : '');
        $('#specNameContainer').show();
        $('#createSpecification').prop('disabled', false);
        
        // Fetch and display scheme devices in the calculation table
        loadDevicesForCalculation(API_URLS.schemeDevices(selectedSchemeId));
    }
    
    // Handles input changes in the main calculation table (price, discount, quantity)
    function handleCalculationInputChange(event) {
        const row = event.target.closest('tr');
        if (row) {
            recalcRow(row); // Recalculate the affected row
            updateTotalSum(); // Update the overall total sum
        }
    }
    
    // Handles input changes in the separate options table
    function handleOptionsInputChange(event) {
        const row = event.target.closest('tr');
        if (row) {
            recalcOptionRow(row); // Recalculate the affected option row
            updateOptionsTotalSum(); // Update the total for separate options
        }
    }
    
    // Handles removing a main item row (and its sub-items)
    function handleRemoveMainRow(event) {
        const row = event.target.closest('tr');
        const itemId = row.getAttribute('data-item-id');
        if (itemId) {
            // Remove all associated sub-item rows first
            $(`#calculationBody tr[data-parent-id="${itemId}"]`).remove();
            // Remove the main row itself
            row.remove();
            // Update counts and totals
            updatePositionsCount();
            updateTotalSum();
            checkCalculationPlaceholder(); // Check if table is now empty
        }
    }
    
    // Handles removing a sub-item row (component or included option)
    function handleRemoveSubRow(event) {
        const row = event.target.closest('tr');
        const parentId = row.getAttribute('data-parent-id');
        row.remove(); // Remove the sub-row
        
        // If the removed row was an option included in the parent's price,
        // we need to recalculate the parent row.
        if (parentId && row.classList.contains('option-item')) {
            const parentRow = $(`#calculationBody tr[data-item-id="${parentId}"]`)[0];
            if (parentRow) recalcRow(parentRow); // Trigger parent recalculation
        }
        // Update the overall total sum regardless
        updateTotalSum();
    }
    
    // Handles removing a row from the separate options table
    function handleRemoveOptionRow(event) {
        const row = event.target.closest('tr');
        row.remove();
        // Update counts and totals for separate options
        updateOptionsCount();
        updateOptionsTotalSum();
        checkOptionsPlaceholder(); // Check if options table is now empty
    }
    
    // Handles changing the device type in the "Add Device" modal
    function handleDeviceTypeChange() {
        const selectedValue = this.value;
        const selectedText = this.options[this.selectedIndex].text.toLowerCase();
        
        // Hide both forms and reset them
        $('#terminal-form, #cabinet-form').hide();
        resetTerminalForm();
        resetCabinetForm();
        
        if (selectedValue) {
            if (selectedText.includes('терминал')) {
                $('#terminal-form').show();
                // No specific Select2 init needed here as it's done in initAllSelect2
            } else if (selectedText.includes('шкаф')) {
                $('#cabinet-form').show();
                // Initialize Select2 for the *first* cabinet terminal entry *now*
                const firstEntry = $('#cabinetTerminalsContainer .cabinet-terminal-entry:first-child');
                if (firstEntry.length) {
                    // Let the init function use the default parent (element.parent())
                    initSelect2ForCabinetTerminalEntry(firstEntry);
                }
            }
        }
    }
    
    // Handles changing the option type in the "Add Option" modal
    function handleOptionTypeChange() {
        const selectedValue = this.value;
        // Hide all option blocks and reset forms
        $('#functionalOptionBlock, #workOptionBlock, #deliveryOptionBlock').hide();
        resetOptionForms();
        
        // Show the relevant block
        if (selectedValue === 'functional') {
            $('#functionalOptionBlock').show();
        } else if (selectedValue === 'work') {
            $('#workOptionBlock').show();
        } else if (selectedValue === 'delivery') {
            $('#deliveryOptionBlock').show();
        }
        // No specific Select2 init needed here as it's done in initAllSelect2
    }
    
    // --- Data Loading & Processing ---
    
    // Sets up the initial state when the main modal is shown
    function setupInitialModalState() {
        // Default to the 'existing' tab
        $('.spec-option[data-option="existing"]').trigger('click');
        // Optionally reset filters here if desired
        // $('#tcoFilter, #participantFilter, #orderFilter').val(null).trigger('change');
        // $('#schemeSearch').val('');
    }
    
    // Fetches and populates the list of existing specifications
    function loadSpecifications() {
        fetchData(API_URLS.specifications)
            .then(data => {
                cachedSpecifications = Array.isArray(data) ? data : (data.results || []);
                filterSpecifications(); // Apply filters after loading
            })
            .catch(error => console.error('Error loading specifications:', error));
    }
    
    // Fetches and populates the list of typical schemes
    function loadTypicalSchemes() {
        fetchData(API_URLS.typicalSchemes)
            .then(data => {
                cachedSchemes = Array.isArray(data) ? data : (data.results || []);
                filterSchemes(); // Apply search filter after loading
            })
            .catch(error => console.error('Error loading typical schemes:', error));
    }
    
    // Fetches devices (for a spec or scheme) and populates the calculation table
    function loadDevicesForCalculation(url) {
        fetchData(url)
            .then(devices => {
                populateCalculationTable(devices); // Populate the table
                // checkCalculationPlaceholder(); // Called inside populateCalculationTable now
            })
            .catch(error => {
                console.error('Error loading devices for calculation:', error);
                showToast('Ошибка загрузки комплектации', 'error');
                resetCalculationTable(); // Clear table on error
            });
    }
    
    // Fetches available device types for the "Add Device" modal dropdown
    function loadDeviceTypes() {
        fetchData(API_URLS.deviceTypes)
            .then(data => {
                const select = document.getElementById('deviceTypeSelect');
                select.innerHTML = '<option value="">-- Выберите тип устройства --</option>'; // Reset options
                // Check for expected data structure
                if (data && data.device_types && Array.isArray(data.device_types)) {
                    data.device_types.forEach(dt => {
                        const opt = document.createElement('option');
                        opt.value = dt.id;
                        opt.textContent = dt.device_type;
                        select.appendChild(opt);
                    });
                } else {
                    console.warn("Unexpected format for device types:", data);
                }
            })
            .catch(error => console.error('Error loading device types:', error));
    }
    
    // --- Filtering ---
    
    // Applies filters to the cached list of specifications
    function filterSpecifications() {
        const tcoId = $('#tcoFilter').val();
        const participantId = $('#participantFilter').val();
        const orderId = $('#orderFilter').val();
        
        // Start with the full cached list
        let filteredSpecs = cachedSpecifications;
        
        // Apply filters sequentially
        if (tcoId) {
            filteredSpecs = filteredSpecs.filter(spec => spec.tco && spec.tco.id == tcoId);
        }
        if (participantId) {
            filteredSpecs = filteredSpecs.filter(spec => spec.participant && spec.participant.id == participantId);
        }
        if (orderId) {
            filteredSpecs = filteredSpecs.filter(spec => spec.order && spec.order.id == orderId);
        }
        
        // Update the table display with filtered results
        populateSpecificationsTable(filteredSpecs);
    }
    
    // Applies search query to the cached list of schemes
    function filterSchemes() {
        const searchQuery = $('#schemeSearch').val().toLowerCase();
        let filteredSchemes = cachedSchemes;
        
        // Filter by name if search query exists
        if (searchQuery) {
            filteredSchemes = filteredSchemes.filter(scheme =>
                scheme.name && scheme.name.toLowerCase().includes(searchQuery)
            );
        }
        
        // Update the table display
        populateSchemesTable(filteredSchemes);
    }
    
    // --- Table Population ---
    
    // Populates the table of existing specifications
    function populateSpecificationsTable(specifications) {
        const tbody = $('#existingSpecificationsTable tbody');
        tbody.empty(); // Clear previous rows
        
        if (!specifications || specifications.length === 0) {
            tbody.append('<tr><td colspan="6" class="text-center text-muted">Спецификации не найдены</td></tr>');
            return;
        }
        
        // Add a row for each specification
        specifications.forEach(spec => {
            const tcoName = spec.tco ? (spec.tco.name || `ТКП №${spec.tco.id}`) : '-';
            const participantName = spec.participant ? spec.participant.name : '-';
            const orderName = spec.order ? `Заказ №${spec.order.order_number}` : '-';
            // Use btn-outline-secondary for the select button
            const rowHtml = `
                <tr>
                    <td>${spec.id}</td>
                    <td>${spec.name || 'Без названия'}</td>
                    <td>${tcoName}</td>
                    <td>${participantName}</td>
                    <td>${orderName}</td>
                    <td>
                        <button type="button" class="btn btn-sm btn-outline-secondary select-specification" data-spec-id="${spec.id}"> <i class="fas fa-check"></i> Выбрать
                        </button>
                    </td>
                </tr>
            `;
            tbody.append(rowHtml);
        });
    }
    
    // Populates the table of typical schemes
    function populateSchemesTable(schemes) {
        const tbody = $('#typicalSchemesTable tbody');
        tbody.empty(); // Clear previous rows
        
        if (!schemes || schemes.length === 0) {
            tbody.append('<tr><td colspan="4" class="text-center text-muted">Типовые схемы не найдены</td></tr>');
            return;
        }
        
        // Add a row for each scheme
        schemes.forEach(scheme => {
            // Use btn-outline-secondary for the select button
            const rowHtml = `
                <tr>
                    <td>${scheme.id}</td>
                    <td>${scheme.name || 'Без названия'}</td>
                    <td>${scheme.device_count || 0}</td>
                    <td>
                        <button type="button" class="btn btn-sm btn-outline-secondary select-scheme" data-scheme-id="${scheme.id}"> <i class="fas fa-check"></i> Выбрать
                        </button>
                    </td>
                </tr>
            `;
            tbody.append(rowHtml);
        });
    }
    
    // Populates the main calculation table with devices and their components/options
    function populateCalculationTable(devices) {
        const tbody = $('#calculationBody');
        tbody.empty(); // Clear previous data
        nextItemId = 1; // Reset internal item counter
        
        // If no devices, ensure placeholder is shown and totals are updated
        if (!devices || devices.length === 0) {
            updatePositionsCount();
            updateTotalSum();
            checkCalculationPlaceholder();
            return;
        }
        
        // Add rows for each device using the internal helper function
        devices.forEach(device => {
            addDeviceRowInternal(device, tbody);
        });
        
        // Update counts, totals, and placeholder visibility after adding all rows
        updatePositionsCount();
        updateTotalSum();
        checkCalculationPlaceholder();
    }
    
    // Internal helper to add a single device row (and its sub-rows) to the table
    function addDeviceRowInternal(device, tbody) {
        const currentItemId = `item-${nextItemId++}`; // Generate unique ID for this item
        const isCabinet = device.type === 'cabinet'; // Check if it's a cabinet
        
        // Create and append the main row for the device
        const mainRow = createMainDeviceRow(device, currentItemId);
        tbody.append(mainRow);
        
        let subRowsHtml = ''; // Accumulate HTML for sub-rows
        
        // If it's a cabinet, add rows for its terminals
        if (isCabinet && device.terminals && Array.isArray(device.terminals)) {
            device.terminals.forEach((terminal, index) => {
                const terminalData = {
                    ...terminal,
                    price: terminal.price ?? 0,
                    discount: terminal.discount ?? 0,
                    quantity: terminal.quantity ?? 1
                };
                // Generate unique ID for the sub-item
                subRowsHtml += createSubDeviceRow(terminalData, currentItemId, `sub-${currentItemId}-term-${index}-${nextItemId++}`);
            });
        }
        
        // Add rows for options included in the price (depends on API response format)
        if (device.included_options && Array.isArray(device.included_options)) {
            device.included_options.forEach((option, index) => {
                // Generate unique ID for the sub-item
                subRowsHtml += createSubOptionRow(option, currentItemId, `sub-${currentItemId}-opt-${index}-${nextItemId++}`);
            });
        }
        
        // Append all generated sub-rows after the main row
        tbody.append(subRowsHtml);
        // Recalculate the main row's sum now that sub-items are potentially added
        recalcRow(mainRow[0]);
    }
    
    // --- HTML Row Creation ---
    
    // Creates the HTML for a main item row in the calculation table
    function createMainDeviceRow(device, itemId) {
        const price = parseFloat(device.price) || 0;
        const discount = parseFloat(device.discount) || 0;
        const quantity = parseInt(device.quantity || device.count || 1, 10);
        const deviceName = device.name || 'Неизвестное устройство';
        // Calculate initial sum (will be updated by recalcRow if options are added)
        const initialSum = (price - price * (discount / 100)) * quantity;
        
        // Create jQuery object for the row
        const row = $(`
            <tr class="main-item-row" data-item-id="${itemId}" data-device-type="${device.type || ''}" data-source-id="${device.id || ''}">
                <td>${deviceName}</td>
                <td><input type="number" class="form-control form-control-sm price-input" value="${price.toFixed(2)}" step="0.01" min="0"></td>
                <td><input type="number" class="form-control form-control-sm discount-input" value="${discount.toFixed(2)}" step="0.01" min="0" max="100"></td>
                <td><input type="number" class="form-control form-control-sm device-quantity-input" value="${quantity}" min="1"></td>
                <td class="row-sum fw-bold">${initialSum.toFixed(2)}</td>
                <td>
                    <button type="button" class="btn btn-sm btn-outline-danger remove-row" title="Удалить ${device.type === 'cabinet' ? 'шкаф' : 'устройство'} со всем содержимым">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </td>
            </tr>
        `);
        // Trigger recalculation immediately to account for potential included options
        // Note: This might be slightly redundant if called again after appending sub-rows, but ensures initial calculation
        recalcRow(row[0]);
        return row;
    }
    
    // Creates the HTML string for a sub-item (component) row
    function createSubDeviceRow(subDevice, parentId, subItemId) {
        const price = parseFloat(subDevice.price) || 0;
        const discount = parseFloat(subDevice.discount) || 0;
        const quantity = parseInt(subDevice.quantity || subDevice.count || 1, 10);
        const subDeviceName = subDevice.name || 'Неизвестный компонент';
        const sum = (price - price * (discount / 100)) * quantity; // Sum for this sub-item
        
        // Use '↳' for visual indentation indication
        return `
            <tr class="sub-item-row" data-parent-id="${parentId}" data-sub-item-id="${subItemId}" data-device-type="${subDevice.type || 'terminal'}">
                <td><span class="text-muted">↳</span> ${subDeviceName}</td>
                <td><input type="number" class="form-control form-control-sm price-input" value="${price.toFixed(2)}" step="0.01" min="0"></td>
                <td><input type="number" class="form-control form-control-sm discount-input" value="${discount.toFixed(2)}" step="0.01" min="0" max="100"></td>
                <td><input type="number" class="form-control form-control-sm device-quantity-input" value="${quantity}" min="0"></td>
                <td class="row-sum">${sum.toFixed(2)}</td>
                <td>
                     <button type="button" class="btn btn-sm btn-outline-secondary remove-sub-row" title="Удалить компонент">
                        <i class="fas fa-times"></i>
                    </button>
                </td>
            </tr>
        `;
    }
    
    // Creates the HTML string for a sub-item (included option) row
    function createSubOptionRow(option, parentId, subItemId) {
        const price = parseFloat(option.price) || 0;
        const discount = parseFloat(option.discount) || 0;
        const quantity = 1; // Quantity is fixed at 1 for included options
        const optionName = option.name || 'Неизвестная опция';
        const sum = (price - price * (discount / 100)) * 1; // Sum based on quantity 1
        
        // Quantity input is hidden and readonly
        return `
            <tr class="sub-item-row option-item" data-parent-id="${parentId}" data-sub-item-id="${subItemId}" data-option-type="${option.option_type || ''}" data-option-id="${option.option_id || ''}">
                <td><span class="text-muted">↳</span> Опция: ${optionName}</td>
                <td><input type="number" class="form-control form-control-sm price-input" value="${price.toFixed(2)}" step="0.01" min="0"></td>
                <td><input type="number" class="form-control form-control-sm discount-input" value="${discount.toFixed(2)}" step="0.01" min="0" max="100"></td>
                <td><input type="number" class="form-control form-control-sm device-quantity-input" value="${quantity}" min="1" readonly style="display: none;"></td> <td class="row-sum">${sum.toFixed(2)}</td>
                <td>
                     <button type="button" class="btn btn-sm btn-outline-secondary remove-sub-row" title="Удалить опцию из расчета">
                        <i class="fas fa-times"></i>
                    </button>
                </td>
            </tr>
        `;
    }
    
    // Creates the HTML string for a row in the separate options table
    function createSeparateOptionRow(optionData, optionRowId) {
        const price = parseFloat(optionData.price) || 0;
        const quantity = parseInt(optionData.quantity, 10) || 1;
        const sum = price * quantity;
        const name = optionData.name || 'Опция';
        
        return `
            <tr data-option-id="${optionRowId}" data-option-type="${optionData.option_type}">
                 <td>${name}</td>
                 <td><input type="number" class="form-control form-control-sm price-input" value="${price.toFixed(2)}" step="0.01" min="0"></td>
                 <td><input type="number" class="form-control form-control-sm quantity-input" value="${quantity}" min="1"></td>
                 <td class="row-sum">${sum.toFixed(2)}</td>
                 <td>
                     <button type="button" class="btn btn-sm btn-outline-danger remove-option-row" title="Удалить опцию">
                         <i class="fas fa-trash-alt"></i>
                     </button>
                 </td>
             </tr>
            `;
    }
    
    
    // --- Calculation Logic ---
    
    // Recalculates the sum for a given row (main or sub) and updates its parent if necessary
    function recalcRow(rowElement) {
        const $row = $(rowElement);
        const price = parseFloat($row.find('.price-input').val()) || 0;
        const discount = parseFloat($row.find('.discount-input').val()) || 0;
        const quantityInput = $row.find('.device-quantity-input');
        const quantity = parseInt(quantityInput.val(), 10) || 0;
        
        let currentSum = (price - price * (discount / 100)) * quantity; // Base sum for the row itself
        
        // If it's a main row, add the contribution of its included options
        if ($row.hasClass('main-item-row')) {
            const itemId = $row.data('item-id');
            let optionsTotalContribution = 0;
            // Find direct children that are option items
            $(`#calculationBody tr.option-item[data-parent-id="${itemId}"]`).each(function () {
                const $optRow = $(this);
                const optPrice = parseFloat($optRow.find('.price-input').val()) || 0;
                const optDiscount = parseFloat($optRow.find('.discount-input').val()) || 0;
                // Option's contribution depends on the PARENT'S quantity
                const parentQuantity = quantity; // Use the already fetched parent quantity
                optionsTotalContribution += (optPrice - optPrice * (optDiscount / 100)) * parentQuantity;
                
                // Update the option's own displayed sum (based on Qty 1)
                const singleOptionSum = (optPrice - optPrice * (optDiscount / 100)) * 1;
                $optRow.find('.row-sum').text(singleOptionSum.toFixed(2));
            });
            currentSum += optionsTotalContribution; // Add options' contribution to the main item's sum
        }
        // If it's an option sub-item, its displayed sum is based on Qty 1
        else if ($row.hasClass('option-item')) {
            currentSum = (price - price * (discount / 100)) * 1;
        }
        // For regular sub-items (terminals), currentSum is already correct based on its own price/discount/qty
        
        // Update the row's displayed sum
        $row.find('.row-sum').text(currentSum.toFixed(2));
        
        // If this row is a sub-item, find its parent and trigger recalculation for it
        if ($row.hasClass('sub-item-row')) {
            const parentId = $row.data('parent-id');
            const $parentRow = $(`#calculationBody tr.main-item-row[data-item-id="${parentId}"]`);
            if ($parentRow.length) {
                // Use setTimeout to avoid potential infinite loops if recalc is too fast/recursive
                setTimeout(() => recalcRow($parentRow[0]), 0);
            }
        }
    }
    
    
    // Recalculates the sum for a row in the separate options table
    function recalcOptionRow(rowElement) {
        const $row = $(rowElement);
        const price = parseFloat($row.find('.price-input').val()) || 0;
        const quantity = parseInt($row.find('.quantity-input').val(), 10) || 0;
        const sum = price * quantity;
        $row.find('.row-sum').text(sum.toFixed(2));
    }
    
    // Calculates and updates the grand total displayed in the footer
    function updateTotalSum() {
        let total = 0;
        $('#calculationBody tr').each(function () {
            // Only sum up main rows and non-option sub-rows (components)
            if ($(this).hasClass('main-item-row') || ($(this).hasClass('sub-item-row') && !$(this).hasClass('option-item'))) {
                total += parseFloat($(this).find('.row-sum').text()) || 0;
            }
            // Included options are already factored into their parent's sum by recalcRow
        });
        $('#totalSumCounter').text(total.toFixed(2)); // Update display
    }
    
    
    // Calculates and updates the total for the separate options table
    function updateOptionsTotalSum() {
        let total = 0;
        $('#calculationBodyOption tr').each(function () {
            total += parseFloat($(this).find('.row-sum').text()) || 0;
        });
        $('#optionsTotalSumCounter').text(total.toFixed(2)); // Update display
    }
    
    // Updates the count of main items
    function updatePositionsCount() {
        const count = $('#calculationBody tr.main-item-row').length;
        $('#positionsCounter').text(count);
    }
    
    // Updates the count of separate options
    function updateOptionsCount() {
        const count = $('#calculationBodyOption tr').length;
        $('#optionsCounter').text(count);
    }
    
    // Shows or hides the placeholder message in the main calculation table
    function checkCalculationPlaceholder() {
        const placeholder = $('#calculationPlaceholder');
        const tbody = $('#calculationBody');
        if (tbody.children('tr').length > 0) {
            placeholder.hide(); // Hide if rows exist
        } else {
            placeholder.show(); // Show if empty
        }
    }
    
    
    // Shows or hides the placeholder message in the separate options table
    function checkOptionsPlaceholder() {
        const placeholder = $('#calculationPlaceholderOption');
        if ($('#calculationBodyOption tr').length > 0) {
            placeholder.hide(); // Hide if rows exist
        } else {
            placeholder.show(); // Show if empty
        }
    }
    
    // Clears the main calculation table
    function resetCalculationTable() {
        $('#calculationBody').empty();
        updatePositionsCount();
        updateTotalSum();
        checkCalculationPlaceholder(); // Ensure placeholder visibility is updated
    }
    
    // Clears the separate options table
    function resetOptionsTable() {
        $('#calculationBodyOption').empty();
        updateOptionsCount();
        updateOptionsTotalSum();
        checkOptionsPlaceholder(); // Ensure placeholder visibility is updated
    }
    
    // Handles click on the "Clear All" button for the main calculation table
    function clearCalculationTable() {
        Swal.fire({ // Use SweetAlert for confirmation
            title: 'Очистить расчет?',
            text: "Все оборудование и опции 'в цену' будут удалены.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33', // Red for danger
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Да, очистить',
            cancelButtonText: 'Отмена'
        }).then((result) => {
            if (result.isConfirmed) { // If user confirms
                resetCalculationTable(); // Clear the table
                showToast('Расчет очищен.', 'success'); // Show success message
            }
        });
    }
    
    // Handles click on the "Clear Options" button for the separate options table
    function clearOptionsTable() {
        Swal.fire({ // Confirmation dialog
            title: 'Очистить опции?',
            text: "Все опции, считающиеся отдельно, будут удалены.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Да, очистить',
            cancelButtonText: 'Отмена'
        }).then((result) => {
            if (result.isConfirmed) { // If user confirms
                resetOptionsTable(); // Clear the table
                showToast('Отдельные опции очищены.', 'success'); // Show success message
            }
        });
    }
    
    
    // --- Add Device Modal Logic ---
    
    // Resets the "Add Device" modal to its initial state
    function resetAddDeviceModal() {
        $('#deviceTypeSelect').val(''); // Reset type dropdown
        $('#terminal-form, #cabinet-form').hide(); // Hide specific forms
        resetTerminalForm(); // Reset terminal form fields
        resetCabinetForm(); // Reset cabinet form fields
        
        // Ensure Select2 fields are properly reset (if initialized)
        if ($('#terminalRzaCode').hasClass('select2-hidden-accessible')) {
            $('#terminalRzaCode').val(null).trigger('change');
        }
        if ($('#terminalModCode').hasClass('select2-hidden-accessible')) {
            $('#terminalModCode').val(null).trigger('change');
        }
        
        // Reset the first cabinet terminal entry's Select2 fields
        const $firstCabinetEntry = $('#cabinetTerminalsContainer .cabinet-terminal-entry:first-child');
        if ($firstCabinetEntry.length) {
            if ($firstCabinetEntry.find('.cabinetTerminalRzaCode').hasClass('select2-hidden-accessible')) {
                $firstCabinetEntry.find('.cabinetTerminalRzaCode').val(null).trigger('change');
            }
            if ($firstCabinetEntry.find('.cabinetTerminalModCode').hasClass('select2-hidden-accessible')) {
                $firstCabinetEntry.find('.cabinetTerminalModCode').val(null).trigger('change');
            }
        }
        // Remove any extra cabinet terminal entries added dynamically
        $('#cabinetTerminalsContainer .cabinet-terminal-entry:not(:first-child)').remove();
    }
    
    // Resets the fields within the terminal-specific part of the modal
    function resetTerminalForm() {
        // Reset Select2 fields if they exist and are initialized
        if ($('#terminalRzaCode').hasClass('select2-hidden-accessible')) {
            $('#terminalRzaCode').val(null).trigger('change');
        }
        // Reset Mod Code dropdown (clear options, disable, reset value)
        $('#terminalModCode').empty().append('<option value="">-- Сначала выберите код --</option>').val('').prop('disabled', true);
        if ($('#terminalModCode').hasClass('select2-hidden-accessible')) {
            $('#terminalModCode').trigger('change'); // Trigger change for Select2 visual update
        }
        // Reset standard input fields
        $('#terminalPrice').val(0);
        $('#terminalDiscount').val(0);
        $('#terminalQuantity').val(1);
    }
    
    // Resets the fields within the cabinet-specific part of the modal
    function resetCabinetForm() {
        // Reset cabinet's own price/discount/quantity
        $('#cabinetPrice').val(0);
        $('#cabinetDiscount').val(0);
        $('#cabinetQuantity').val(1);
        
        // Reset the *first* terminal entry within the cabinet form
        const firstEntry = $('#cabinetTerminalsContainer .cabinet-terminal-entry:first-child');
        if (firstEntry.length) {
            // Reset Select2 fields if initialized
            if (firstEntry.find('.cabinetTerminalRzaCode').hasClass('select2-hidden-accessible')) {
                firstEntry.find('.cabinetTerminalRzaCode').val(null).trigger('change');
            } else {
                firstEntry.find('.cabinetTerminalRzaCode').val(''); // Reset standard select if not Select2
            }
            // Reset Mod Code dropdown
            firstEntry.find('.cabinetTerminalModCode').empty().append('<option value="">-- Сначала выберите код --</option>').val('').prop('disabled', true);
            if (firstEntry.find('.cabinetTerminalModCode').hasClass('select2-hidden-accessible')) {
                firstEntry.find('.cabinetTerminalModCode').trigger('change');
            }
            // Reset input fields for the first terminal
            firstEntry.find('.cabinetTerminalPrice').val(0);
            firstEntry.find('.cabinetTerminalDiscount').val(0);
            firstEntry.find('.cabinetTerminalQuantity').val(1);
        }
        // Remove any dynamically added terminal entries
        $('#cabinetTerminalsContainer .cabinet-terminal-entry:not(:first-child)').remove();
    }
    
    // Adds a new set of fields for adding another terminal within the cabinet form
    function addCabinetTerminalEntry() {
        const container = $('#cabinetTerminalsContainer');
        // Clone the first terminal entry structure
        const newEntry = container.find('.cabinet-terminal-entry:first-child').clone();
        
        // --- Reset values and state of the cloned entry ---
        // Reset number inputs to defaults (0 for price/discount, 1 for quantity)
        newEntry.find('input[type="number"]').val(function () {
            const id = this.id || ''; // Get input ID if available
            return id.includes('Quantity') ? 1 : 0;
        });
        // Reset select elements
        newEntry.find('select.cabinetTerminalRzaCode').val('');
        newEntry.find('select.cabinetTerminalModCode').empty().append('<option value="">-- Сначала выберите код --</option>').prop('disabled', true);
        
        // --- Crucially: Remove Select2 specific classes and data before re-initializing ---
        newEntry.find('.select2-container').remove(); // Remove the Select2 generated container
        newEntry.find('select').removeClass('select2-hidden-accessible') // Remove Select2 class
            .removeAttr('data-select2-id') // Remove Select2 data attributes
            .removeAttr('tabindex')
            .removeAttr('aria-hidden');
        
        // Append the cleaned clone to the container
        container.append(newEntry);
        // Initialize Select2 for the newly added entry, let parent default
        initSelect2ForCabinetTerminalEntry(newEntry);
    }
    
    
    // Removes a terminal entry from the cabinet form
    function removeCabinetTerminalEntry(event) {
        // Ensure at least one terminal entry remains
        if ($('#cabinetTerminalsContainer .cabinet-terminal-entry').length > 1) {
            const entryToRemove = $(event.target).closest('.cabinet-terminal-entry');
            // Destroy Select2 instances within the entry before removing the element
            entryToRemove.find('select').each(function () {
                if ($(this).hasClass('select2-hidden-accessible')) {
                    try {
                        $(this).select2('destroy');
                    } catch (e) {
                        console.warn("Error destroying Select2 before removing entry:", e);
                    }
                }
            });
            entryToRemove.remove(); // Remove the entry from the DOM
        } else {
            // Notify user if trying to remove the last one
            showToast('Нельзя удалить последний терминал.', 'warning');
        }
    }
    
    // Collects data from the modal and adds the new device to the calculation table
    function saveDevice() {
        const deviceTypeSelect = document.getElementById('deviceTypeSelect');
        const selectedText = deviceTypeSelect.options[deviceTypeSelect.selectedIndex].text.toLowerCase();
        let newDeviceData = null;
        
        try {
            // Collect data based on the selected device type
            if (selectedText.includes('терминал')) {
                newDeviceData = collectTerminalData();
            } else if (selectedText.includes('шкаф')) {
                newDeviceData = collectCabinetData();
            } else {
                // No valid type selected
                showToast('Пожалуйста, выберите тип устройства.', 'warning');
                return;
            }
            
            // If data collection was successful
            if (newDeviceData) {
                const tbody = $('#calculationBody');
                // Add the row(s) to the calculation table
                addDeviceRowInternal(newDeviceData, tbody);
                // Update counts, totals, and placeholder visibility
                updatePositionsCount();
                updateTotalSum();
                checkCalculationPlaceholder();
                
                // Close the "Add Device" modal
                const addDeviceModal = bootstrap.Modal.getInstance(document.getElementById('addDeviceModal'));
                addDeviceModal.hide();
                showToast('Оборудование добавлено в расчет.', 'success'); // Success notification
            }
        } catch (error) {
            // Handle errors during data collection (e.g., missing fields)
            console.error("Error saving device:", error);
            showToast(error.message || 'Ошибка сохранения устройства.', 'error'); // Show error message
        }
    }
    
    // Collects data specifically for a terminal from the modal form
    function collectTerminalData() {
        const rzaSelect = $('#terminalRzaCode');
        const modSelect = $('#terminalModCode');
        const rzaId = rzaSelect.val();
        const modId = modSelect.val();
        
        // Basic validation
        if (!rzaId) {
            throw new Error("Выберите функциональный код терминала.");
        }
        // Mod code might be optional, adjust validation if required
        // if (!modId) throw new Error("Выберите код модификации терминала.");
        
        // Get selected text for display name generation
        const rzaText = rzaSelect.select2('data')[0]?.text || rzaId;
        const modText = modSelect.select2('data')[0]?.text || modId || '';
        
        // Return structured data for the terminal
        return {
            type: 'terminal',
            creation_type: 'from_manual', // Indicate it was added manually
            name: `Терминал Бреслер-0107.${rzaText}${modText ? '.' + modText : ''}`,
            price: parseFloat($('#terminalPrice').val()) || 0,
            discount: parseFloat($('#terminalDiscount').val()) || 0,
            quantity: parseInt($('#terminalQuantity').val(), 10) || 1,
            device_rza_id: rzaId, // Store IDs for backend reference
            mod_rza_id: modId,
            id: `manual-${nextItemId}` // Assign temporary unique ID
        };
    }
    
    // Collects data specifically for a cabinet (including its terminals)
    function collectCabinetData() {
        const cabinetQuantity = parseInt($('#cabinetQuantity').val(), 10) || 1;
        if (cabinetQuantity <= 0) {
            throw new Error("Количество шкафов должно быть больше нуля.");
        }
        
        let cabinetTerminals = []; // Array to hold data for terminals inside the cabinet
        let terminalCodesForName = []; // Array to build the cabinet name
        let hasError = false;
        let errorMsg = '';
        
        // Iterate over each terminal entry within the cabinet form
        $('#cabinetTerminalsContainer .cabinet-terminal-entry').each(function (index) {
            if (hasError) return false; // Stop iteration if an error was found
            
            const $entry = $(this);
            const rzaSelect = $entry.find('.cabinetTerminalRzaCode');
            const modSelect = $entry.find('.cabinetTerminalModCode');
            const rzaId = rzaSelect.val();
            const modId = modSelect.val();
            
            // Validation for each terminal
            if (!rzaId) {
                hasError = true;
                errorMsg = `Терминал ${index + 1}: Выберите функциональный код.`;
                return false; // Stop .each loop
            }
            // Optional Mod Code validation:
            // if (!modId) { hasError = true; errorMsg = `Терминал ${index + 1}: Выберите код модификации.`; return false; }
            
            // Get selected text for names
            const rzaText = rzaSelect.select2('data')[0]?.text || rzaId;
            const modText = modSelect.select2('data')[0]?.text || modId || '';
            const terminalDisplayName = `Терминал Бреслер-0107.${rzaText}${modText ? '.' + modText : ''}`;
            terminalCodesForName.push(rzaText + (modText ? '.' + modText : '')); // Collect codes for cabinet name
            
            // Add terminal data to the array
            cabinetTerminals.push({
                type: 'terminal', // Mark as a component terminal
                name: terminalDisplayName,
                price: parseFloat($entry.find('.cabinetTerminalPrice').val()) || 0,
                discount: parseFloat($entry.find('.cabinetTerminalDiscount').val()) || 0,
                quantity: parseInt($entry.find('.cabinetTerminalQuantity').val(), 10) || 1,
                device_rza_id: rzaId, // Store IDs
                mod_rza_id: modId,
                id: `manual-sub-${nextItemId}-${index}` // Temporary unique sub-item ID
            });
        });
        
        // If validation failed during iteration, throw the error
        if (hasError) {
            throw new Error(errorMsg);
        }
        if (cabinetTerminals.length === 0) {
            throw new Error("Добавьте хотя бы один терминал в шкаф.");
        }
        
        // Return structured data for the cabinet
        return {
            type: 'cabinet',
            creation_type: 'from_manual',
            name: `Шкаф Бреслер-0117.${terminalCodesForName.join('+')}`, // Construct name
            price: parseFloat($('#cabinetPrice').val()) || 0, // Price of the cabinet itself
            discount: parseFloat($('#cabinetDiscount').val()) || 0,
            quantity: cabinetQuantity,
            terminals: cabinetTerminals, // Include array of terminal data
            id: `manual-${nextItemId}` // Assign temporary unique ID
        };
    }
    
    
    // --- Add Option Modal Logic ---
    // Resets the "Add Option" modal
    function resetAddOptionModal() {
        $('#optionTypeSelect').val(''); // Reset type dropdown
        // Hide all specific option blocks
        $('#functionalOptionBlock, #workOptionBlock, #deliveryOptionBlock').hide();
        resetOptionForms(); // Reset fields within those blocks
        
        // Reset Select2 fields if they are initialized
        if ($('#functionalOptionSelect').hasClass('select2-hidden-accessible')) {
            $('#functionalOptionSelect').val(null).trigger('change');
        }
        if ($('#workOptionSelect').hasClass('select2-hidden-accessible')) {
            $('#workOptionSelect').val(null).trigger('change');
        }
    }
    
    // Resets the fields within the different option type blocks
    function resetOptionForms() {
        // Functional Option Block
        if ($('#functionalOptionSelect').hasClass('select2-hidden-accessible')) {
            $('#functionalOptionSelect').val(null).trigger('change');
        } else {
            $('#functionalOptionSelect').val(''); // Reset standard select
        }
        $('#functionalOptionPrice').val(0);
        $('#functionalIncludeInPrice').prop('checked', true); // Default check state
        
        // Work Option Block
        if ($('#workOptionSelect').hasClass('select2-hidden-accessible')) {
            $('#workOptionSelect').val(null).trigger('change');
        } else {
            $('#workOptionSelect').val(''); // Reset standard select
        }
        $('#workOptionPrice').val(0);
        $('#workOptionQuantity').val(1);
        $('#workIncludeInPrice').prop('checked', false); // Default check state
        
        // Delivery Option Block
        $('#deliveryOptionSelect').val('yes'); // Default value
        $('#deliveryOptionPrice').val(0);
        $('#deliveryIncludeInPrice').prop('checked', false); // Default check state
    }
    
    // Collects data and saves the option (either to main table or separate table)
    function saveOption() {
        const optionType = $('#optionTypeSelect').val();
        let optionData = null; // To store collected option details
        let includeInPrice = false; // Flag to determine where to add the option
        let optionName = 'Опция'; // Default name
        let optionIdSuffix = ''; // For generating unique IDs
        
        try {
            // Collect data based on selected option type
            if (optionType === 'functional') {
                const select = $('#functionalOptionSelect');
                const paramId = select.val();
                if (!paramId) throw new Error("Выберите функциональный параметр.");
                optionIdSuffix = `func-${paramId}`;
                optionData = {
                    option_type: 'functional',
                    parameter_id: paramId,
                    price: parseFloat($('#functionalOptionPrice').val()) || 0,
                    discount: 0, // Default discount for options
                    quantity: 1, // Fixed quantity for included functional options
                    option_id: `opt-${optionIdSuffix}` // Base option ID
                };
                optionName = select.select2('data')[0]?.text || `Параметр ${paramId}`;
                includeInPrice = $('#functionalIncludeInPrice').is(':checked');
                
            } else if (optionType === 'work') {
                const select = $('#workOptionSelect');
                const workId = select.val();
                if (!workId) throw new Error("Выберите тип работ.");
                optionIdSuffix = `work-${workId}`;
                optionData = {
                    option_type: 'work',
                    work_type_id: workId,
                    price: parseFloat($('#workOptionPrice').val()) || 0,
                    discount: 0,
                    quantity: parseInt($('#workOptionQuantity').val(), 10) || 1,
                    option_id: `opt-${optionIdSuffix}`
                };
                optionName = select.select2('data')[0]?.text || `Работа ${workId}`;
                includeInPrice = $('#workIncludeInPrice').is(':checked');
                
            } else if (optionType === 'delivery') {
                optionIdSuffix = `del-${$('#deliveryOptionSelect').val()}`;
                optionData = {
                    option_type: 'delivery',
                    delivery_type: $('#deliveryOptionSelect').val(),
                    price: parseFloat($('#deliveryOptionPrice').val()) || 0,
                    discount: 0,
                    quantity: 1, // Fixed quantity for delivery
                    option_id: `opt-${optionIdSuffix}`
                };
                optionName = `Доставка (${$('#deliveryOptionSelect option:selected').text()})`;
                includeInPrice = $('#deliveryIncludeInPrice').is(':checked');
                
            } else {
                // No valid type selected
                showToast('Выберите тип опции.', 'warning');
                return;
            }
            
            optionData.name = optionName; // Add collected name to data object
            
            // Add the option based on the 'includeInPrice' flag
            if (includeInPrice) {
                // Add as sub-rows to all existing main items
                const mainRows = $('#calculationBody tr.main-item-row');
                if (mainRows.length === 0) {
                    showToast('Нет оборудования для добавления опции "в цену".', 'warning');
                    return; // Cannot add if no main items exist
                }
                // Iterate over each main item and add the option sub-row
                mainRows.each(function () {
                    const parentId = $(this).data('item-id');
                    // Generate a unique ID for this specific sub-item instance
                    const subItemId = `sub-${parentId}-${optionIdSuffix}-${nextItemId++}`;
                    const subRowHtml = createSubOptionRow(optionData, parentId, subItemId);
                    // Insert the option row after the last sub-row of the parent, or after the parent itself
                    let lastSubRow = $(`#calculationBody tr[data-parent-id="${parentId}"]`).last();
                    if (lastSubRow.length) {
                        lastSubRow.after(subRowHtml);
                    } else {
                        $(this).after(subRowHtml);
                    }
                    recalcRow(this); // Recalculate the parent row's sum
                });
                updateTotalSum(); // Update the grand total
                showToast(`Опция "${optionName}" добавлена в цену оборудования.`, 'success');
                
            } else {
                // Add to the separate options table
                const optionRowId = `opt-sep-${optionIdSuffix}-${nextItemId++}`; // Unique ID for this row
                const optionRowHtml = createSeparateOptionRow(optionData, optionRowId);
                $('#calculationBodyOption').append(optionRowHtml);
                // Update counts and totals for the separate options table
                updateOptionsCount();
                updateOptionsTotalSum();
                checkOptionsPlaceholder(); // Check visibility of placeholder
                showToast(`Опция "${optionName}" добавлена в отдельные опции.`, 'success');
            }
            
            // Close the "Add Option" modal
            const addOptionModal = bootstrap.Modal.getInstance(document.getElementById('addOptionModal'));
            addOptionModal.hide();
            checkCalculationPlaceholder(); // Also check main placeholder in case adding option was the first action
            
        } catch (error) {
            // Handle validation errors from data collection
            console.error("Error saving option:", error);
            showToast(error.message || 'Ошибка сохранения опции.', 'error');
        }
    }
    
    
    // --- Specification Creation ---
    
    // Collects all data from the modal and sends it to the backend to create the specification
    function createSpecification() {
        const specificationName = $('#newSpecificationName').val().trim();
        // Validate specification name
        if (!specificationName) {
            showToast('Введите название новой спецификации.', 'warning');
            return;
        }
        
        const activeOption = $('.spec-option.active').data('option'); // Get the active creation mode
        // Prepare the data structure to send to the backend
        let requestData = {
            name: specificationName,
            order_number: currentOrderNumber, // Include order number if available
            devices: [], // Array for main devices and their included components/options
            options: [] // Array for separately priced options
        };
        
        // Set creation type and source ID based on the active tab
        if (activeOption === 'existing') {
            if (!selectedSpecificationId) {
                showToast('Не выбрана существующая спецификация для копирования.', 'warning');
                return;
            }
            requestData.source_specification_id = selectedSpecificationId;
            requestData.creation_type = 'from_existing';
        } else if (activeOption === 'scheme') {
            if (!selectedSchemeId) {
                showToast('Не выбрана типовая схема для копирования.', 'warning');
                return;
            }
            requestData.source_scheme_id = selectedSchemeId;
            requestData.creation_type = 'from_scheme';
        } else if (activeOption === 'new') {
            requestData.creation_type = 'new';
        } else {
            showToast('Неизвестный тип создания спецификации.', 'error');
            return;
        }
        
        // --- Collect data from the main calculation table ---
        $('#calculationBody tr.main-item-row').each(function () {
            const $mainRow = $(this);
            const itemId = $mainRow.data('item-id');
            // Structure for the main device
            const mainDevice = {
                name: $mainRow.find('td:first-child').text().trim(),
                type: $mainRow.data('device-type'),
                source_id: $mainRow.data('source-id'), // Original ID if copied/loaded
                price: parseFloat($mainRow.find('.price-input').val()) || 0,
                discount: parseFloat($mainRow.find('.discount-input').val()) || 0,
                quantity: parseInt($mainRow.find('.device-quantity-input').val(), 10) || 1,
                components: [], // To hold sub-devices (like terminals)
                included_options: [] // To hold options included in price
            };
            
            // Collect component sub-items (e.g., terminals in a cabinet)
            $(`#calculationBody tr.sub-item-row:not(.option-item)[data-parent-id="${itemId}"]`).each(function () {
                const $subRow = $(this);
                mainDevice.components.push({
                    name: $subRow.find('td:first-child').text().replace('↳', '').trim(), // Clean name
                    type: $subRow.data('device-type'),
                    price: parseFloat($subRow.find('.price-input').val()) || 0,
                    discount: parseFloat($subRow.find('.discount-input').val()) || 0,
                    quantity: parseInt($subRow.find('.device-quantity-input').val(), 10) || 0,
                    // Include source IDs or other relevant data if needed
                });
            });
            
            // Collect included option sub-items
            $(`#calculationBody tr.sub-item-row.option-item[data-parent-id="${itemId}"]`).each(function () {
                const $optRow = $(this);
                mainDevice.included_options.push({
                    name: $optRow.find('td:first-child').text().replace('↳ Опция:', '').trim(), // Clean name
                    option_type: $optRow.data('option-type'), // Type of option
                    option_id: $optRow.data('option-id'), // Original option ID (e.g., parameter ID, work type ID)
                    price: parseFloat($optRow.find('.price-input').val()) || 0,
                    discount: parseFloat($optRow.find('.discount-input').val()) || 0,
                    quantity: 1 // Quantity is always 1 for included options
                });
            });
            
            requestData.devices.push(mainDevice); // Add the complete main device data to the request
        });
        
        // --- Collect data from the separate options table ---
        $('#calculationBodyOption tr').each(function () {
            const $optRow = $(this);
            requestData.options.push({
                name: $optRow.find('td:first-child').text().trim(),
                option_type: $optRow.data('option-type'),
                option_id: $optRow.data('option-id'), // Original option ID
                price: parseFloat($optRow.find('.price-input').val()) || 0,
                quantity: parseInt($optRow.find('.quantity-input').val(), 10) || 1,
            });
        });
        
        
        // --- Send data to the backend API ---
        console.log("Sending specification data:", JSON.stringify(requestData, null, 2)); // Log data for debugging
        
        // Disable button to prevent multiple submissions
        $('#createSpecification').prop('disabled', true).html('<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Создание...');
        
        
        fetch(API_URLS.createSpecification, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                'X-CSRFToken': getCookie('csrftoken') // Include CSRF token
            },
            body: JSON.stringify(requestData) // Send collected data as JSON
        })
            .then(handleFetchResponse) // Process the response
            .then(data => {
                showToast('Спецификация успешно создана!', 'success'); // Show success
                const modal = bootstrap.Modal.getInstance(mainModalEl);
                modal.hide(); // Close the modal
                window.location.reload(); // Reload the page to reflect changes
            })
            .catch(error => {
                // Handle errors during API call
                console.error('Error creating specification:', error);
                showToast(`Ошибка создания: ${error.message}`, 'error'); // Show error message
                $('#createSpecification').prop('disabled', false).text('Создать спецификацию'); // Re-enable button
            });
    }
    
    
    // --- Utility Functions ---
    
    // Gets a cookie value by name (needed for CSRF token)
    function getCookie(name) {
        let cookieValue = null;
        if (document.cookie && document.cookie !== '') {
            const cookies = document.cookie.split(';');
            for (let i = 0; i < cookies.length; i++) {
                const cookie = cookies[i].trim();
                if (cookie.substring(0, name.length + 1) === (name + '=')) {
                    cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                    break;
                }
            }
        }
        return cookieValue;
    }
    
    // General purpose function to fetch data from an API endpoint
    async function fetchData(url, options = {}) {
        const defaultOptions = {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
            }
            // Add CSRF token here if needed for non-GET requests globally
        };
        const fetchOptions = {...defaultOptions, ...options};
        
        try {
            const response = await fetch(url, fetchOptions);
            // Use a common response handler to check status and parse data
            return await handleFetchResponse(response);
        } catch (error) {
            // Handle network errors or other issues during fetch
            console.error(`Fetch error from ${url}:`, error);
            throw new Error(`Network error or server unavailable when fetching from ${url}.`);
        }
    }
    
    // Handles the response from a fetch request, checking status and parsing JSON/text
    async function handleFetchResponse(response) {
        const contentType = response.headers.get("content-type");
        let data;
        
        // Try to parse based on content type
        if (contentType && contentType.includes("application/json")) {
            data = await response.json();
        } else {
            data = await response.text(); // Assume text otherwise
            // If response is not OK, try to parse text as JSON for error details
            if (!response.ok) {
                try {
                    const errorData = JSON.parse(data);
                    const message = errorData.detail || errorData.error || JSON.stringify(errorData);
                    throw new Error(message || `Server error: ${response.status} ${response.statusText}`);
                } catch (e) {
                    // If parsing fails, use the text or status
                    throw new Error(data || `Server error: ${response.status} ${response.statusText}`);
                }
            }
            // If response is OK but not JSON, return the text
            return data;
        }
        
        // If response is JSON but not OK, extract error message
        if (!response.ok) {
            const message = data.detail || data.error || data.message || JSON.stringify(data);
            throw new Error(message || `Server error: ${response.status} ${response.statusText}`);
        }
        
        // Return parsed JSON data if response is OK
        return data;
    }
    
    
    // Shows a confirmation dialog before potentially overwriting data
    function confirmOverride(message = 'Это действие перезапишет текущие данные. Продолжить?') {
        // Check if there's actually data in the tables to be overwritten
        if ($('#calculationBody tr').length === 0 && $('#calculationBodyOption tr').length === 0) {
            return Promise.resolve(true); // No data, proceed without confirmation
        }
        // Show SweetAlert confirmation dialog
        return Swal.fire({
            title: 'Внимание!',
            text: message,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Да, продолжить',
            cancelButtonText: 'Отмена'
        }).then((result) => {
            return result.isConfirmed; // Return true if confirmed, false otherwise
        });
    }
    
    // Displays a short notification message (toast)
    function showToast(message, icon = 'info') {
        const Toast = Swal.mixin({
            toast: true,
            position: 'top-end', // Position at top-right
            showConfirmButton: false, // No confirmation button
            timer: 3000, // Auto-close after 3 seconds
            timerProgressBar: true, // Show progress bar
            didOpen: (toast) => { // Pause timer on hover
                toast.addEventListener('mouseenter', Swal.stopTimer);
                toast.addEventListener('mouseleave', Swal.resumeTimer);
            }
        });
        
        Toast.fire({
            icon: icon, // 'success', 'error', 'warning', 'info', 'question'
            title: message
        });
    }
    
    // Updates the options in a Mod Code dropdown based on the selected RZA Code
    function updateModCodeOptions($modSelectElement, terminalId) {
        // Clear existing options, show loading message, disable dropdown
        $modSelectElement.empty().append('<option value="">Загрузка...</option>').prop('disabled', true).trigger('change');
        
        if (terminalId) {
            // Fetch Mod Code options based on the selected terminalId
            fetchData(`${API_URLS.modRza}?terminalId=${terminalId}`)
                .then(data => {
                    // Clear loading message, add placeholder
                    $modSelectElement.empty().append('<option value="">-- Выберите модификацию --</option>');
                    // Populate with new options if data is valid
                    if (Array.isArray(data)) {
                        data.forEach(item => {
                            $modSelectElement.append(`<option value="${item.id}">${item.mod_code}</option>`);
                        });
                    } else {
                        console.warn("Unexpected format for mod codes:", data);
                    }
                    // Enable the dropdown and trigger change for Select2 update
                    $modSelectElement.prop('disabled', false).trigger('change');
                })
                .catch(error => {
                    // Handle errors during fetch
                    console.error('Error loading mod codes:', error);
                    $modSelectElement.empty().append('<option value="">Ошибка загрузки</option>').prop('disabled', true);
                    showToast('Не удалось загрузить модификации.', 'error');
                });
        } else {
            // If no terminalId is selected, keep dropdown disabled with placeholder
            $modSelectElement.empty().append('<option value="">-- Сначала выберите код --</option>').prop('disabled', true).trigger('change');
        }
    }
    
})