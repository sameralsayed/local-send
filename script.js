/* ===== LocalSend - File Transfer JavaScript ===== */
/* Copyright Samer Elsayed */

(function () {
    'use strict';
    var $ = jQuery;

    var state = {
        files: [],
        selectedTarget: 'tv',
        transferring: false,
        history: [],
        transferMode: 'send'
    };

    function init() {
        bindEvents();
        initParticles();
        animateStats();
        setupNavbar();
        setupScrollAnimations();
        setupDropZone();
    }

    function bindEvents() {
        $('#sendFileInput').on('change', handleFileSelect);
        $('#backToTop').on('click', function () { $('html, body').animate({ scrollTop: 0 }, 300); });
        $(window).on('scroll', function () {
            $('#backToTop').toggleClass('visible', $(this).scrollTop() > 300);
            $('.navbar').toggleClass('scrolled', $(this).scrollTop() > 50);
        });
        $('.nav-link').on('click', function (e) {
            var href = $(this).attr('href');
            if (href && href.startsWith('#')) {
                e.preventDefault();
                var target = $(href);
                if (target.length) $('html, body').animate({ scrollTop: target.offset().top - 80 }, 500);
                $('.navbar-collapse').collapse('hide');
            }
        });
    }

    window.scrollToTransfer = function () {
        $('html, body').animate({ scrollTop: $('#transfer').offset().top - 80 }, 500);
    };
    window.scrollToDevices = function () {
        $('html, body').animate({ scrollTop: $('#devices').offset().top - 80 }, 500);
    };

    window.selectDevice = function (el) {
        $('.network-device').removeClass('selected');
        $(el).addClass('selected');
    };

    window.selectTarget = function (el) {
        if (state.transferring) return;
        $('.target-device').removeClass('selected');
        $(el).addClass('selected');
        state.selectedTarget = $(el).data('target');
        updateSendButton();
    };

    window.scanDevices = function () {
        var btn = $('.add-device-btn');
        btn.html('<div class="scanning"><i class="fas fa-search"></i> Scanning network...</div>');
        setTimeout(function () {
            btn.html('<i class="fas fa-check"></i> Scan Complete - All devices found');
            setTimeout(function () {
                btn.html('<i class="fas fa-search"></i> Scan for Devices');
            }, 2000);
        }, 2000);
    };

    window.switchTransferMode = function (mode) {
        state.transferMode = mode;
        $('.transfer-tab').removeClass('active');
        $('.transfer-tab[data-mode="' + mode + '"]').addClass('active');
        $('.transfer-panel').removeClass('active');
        $('#panel' + mode.charAt(0).toUpperCase() + mode.slice(1)).addClass('active');
    };

    window.toggleOption = function (el) {
        $(el).toggleClass('active');
    };

    function handleFileSelect(e) {
        addFiles(e.target.files);
    }

    function addFiles(fileList) {
        for (var i = 0; i < fileList.length; i++) {
            var exists = state.files.some(function (f) { return f.name === fileList[i].name && f.size === fileList[i].size; });
            if (!exists) state.files.push(fileList[i]);
        }
        renderFileQueue();
    }

    function renderFileQueue() {
        var list = $('#queueList');
        list.empty();
        if (state.files.length === 0) {
            $('#fileQueue').hide();
            $('#sendDropZone').show();
            updateSendButton();
            return;
        }
        $('#sendDropZone').hide();
        $('#fileQueue').show();
        var totalSize = 0;
        state.files.forEach(function (file, index) {
            totalSize += file.size;
            var icon = getFileIcon(file.name);
            var item = $('<div class="queue-item"><i class="' + icon + '"></i><span class="qi-name">' + escapeHtml(file.name) + '</span><span class="qi-size">' + formatSize(file.size) + '</span><button class="qi-remove" data-index="' + index + '"><i class="fas fa-times"></i></button></div>');
            list.append(item);
        });
        $('#queueSummary').text(state.files.length + ' files (' + formatSize(totalSize) + ')');
        updateSendButton();
        list.find('.qi-remove').on('click', function () {
            var idx = parseInt($(this).data('index'));
            state.files.splice(idx, 1);
            renderFileQueue();
        });
    }

    window.clearFileQueue = function () {
        state.files = [];
        renderFileQueue();
        $('#sendDropZone').show();
    };

    function updateSendButton() {
        var btn = $('#sendBtn');
        btn.prop('disabled', state.files.length === 0 || !state.selectedTarget);
    }

    function setupDropZone() {
        var zone = document.getElementById('sendDropZone');
        if (!zone) return;
        zone.addEventListener('dragover', function (e) { e.preventDefault(); zone.classList.add('drag-over'); });
        zone.addEventListener('dragleave', function () { zone.classList.remove('drag-over'); });
        zone.addEventListener('drop', function (e) { e.preventDefault(); zone.classList.remove('drag-over'); addFiles(e.dataTransfer.files); });
        zone.addEventListener('click', function (e) {
            if (e.target.tagName !== 'BUTTON' && !e.target.closest('button')) { $('#sendFileInput').click(); }
        });
    }

    window.startTransfer = function () {
        if (state.files.length === 0 || state.transferring) return;
        state.transferring = true;
        var targetName = $('.target-device.selected .td-name').text() || 'Unknown Device';
        $('#activeTransfer').show();
        $('#atFileName').text('Sending ' + state.files.length + ' file(s)...');
        $('#atDeviceInfo').text('To: ' + targetName);
        var fileItems = '';
        state.files.forEach(function (file) {
            var icon = getFileIcon(file.name);
            fileItems += '<div class="queue-item"><i class="' + icon + '"></i><span class="qi-name">' + escapeHtml(file.name) + '</span><span class="qi-size">' + formatSize(file.size) + '</span></div>';
        });
        $('#atFiles').html(fileItems);
        simulateTransfer(targetName);
    };

    function simulateTransfer(targetName) {
        var totalSize = 0;
        state.files.forEach(function (f) { totalSize += f.size; });
        var progress = 0;
        var interval = setInterval(function () {
            progress += Math.random() * 5 + 2;
            if (progress >= 100) {
                progress = 100;
                clearInterval(interval);
                setTimeout(function () { completeTransfer(targetName, totalSize); }, 300);
            }
            $('#transferProgressBar').css('width', progress + '%');
            $('#atPercent').text(Math.round(progress) + '%');
            var speed = (Math.random() * 50 + 30).toFixed(1);
            $('#atSpeed').text(speed + ' MB/s');
            var remaining = ((100 - progress) / 100 * (totalSize / (speed * 1024 * 1024))).toFixed(1);
            if (remaining < 0.1) remaining = '< 1';
            $('#atEta').text(remaining + 's remaining');
            if (progress < 30) $('#atFileName').text('Connecting...');
            else if (progress < 100) $('#atFileName').text('Transferring files...');
        }, 200);
    }

    function completeTransfer(targetName, totalSize) {
        state.history.unshift({ type: 'sent', name: state.files.length + ' file(s)', size: formatSize(totalSize), target: targetName, time: new Date().toLocaleTimeString(), date: new Date().toLocaleDateString() });
        renderHistory();
        $('#atFileName').text('Transfer Complete!');
        $('#atDeviceInfo').text('Successfully sent to ' + targetName);
        $('#transferProgressBar').css('width', '100%');
        $('#atPercent').text('100%');
        $('#atSpeed').text('--');
        $('#atEta').text('Complete');
        setTimeout(function () {
            $('#activeTransfer').hide();
            state.files = [];
            state.transferring = false;
            renderFileQueue();
            $('#transferProgressBar').css('width', '0%');
        }, 2000);
    }

    window.cancelTransfer = function () {
        state.transferring = false;
        $('#activeTransfer').hide();
        $('#transferProgressBar').css('width', '0%');
    };

    function renderHistory() {
        var container = $('#historyContainer');
        container.empty();
        if (state.history.length === 0) {
            container.html('<div class="history-empty"><i class="fas fa-history"></i><h4>No Transfer History</h4><p>Your completed transfers will appear here</p></div>');
            return;
        }
        state.history.forEach(function (item) {
            var iconClass = item.type === 'sent' ? 'sent' : 'received';
            var iconName = item.type === 'sent' ? 'fa-paper-plane' : 'fa-inbox';
            var el = $('<div class="history-item"><div class="hi-icon ' + iconClass + '"><i class="fas ' + iconName + '"></i></div><div class="hi-info"><div class="hi-name">' + escapeHtml(item.name) + '</div><div class="hi-meta">' + item.size + ' &bull; ' + item.target + ' &bull; ' + item.time + '</div></div><span class="hi-status done">Done</span></div>');
            container.append(el);
        });
    }

    function formatSize(bytes) {
        if (bytes === 0) return '0 B';
        var units = ['B', 'KB', 'MB', 'GB'];
        var i = Math.floor(Math.log(bytes) / Math.log(1024));
        return (bytes / Math.pow(1024, i)).toFixed(i > 0 ? 1 : 0) + ' ' + units[i];
    }

    function getFileIcon(name) {
        var ext = name.split('.').pop().toLowerCase();
        var icons = {
            pdf: 'fas fa-file-pdf text-blue',
            jpg: 'fas fa-file-image text-green', jpeg: 'fas fa-file-image text-green', png: 'fas fa-file-image text-green', gif: 'fas fa-file-image text-green',
            mp3: 'fas fa-file-audio text-purple', wav: 'fas fa-file-audio text-purple',
            mp4: 'fas fa-file-video text-orange', avi: 'fas fa-file-video text-orange', mkv: 'fas fa-file-video text-orange',
            zip: 'fas fa-file-zipper text-orange', rar: 'fas fa-file-archive text-orange',
            js: 'fas fa-file-code text-blue', html: 'fas fa-file-code text-orange', css: 'fas fa-file-code text-purple',
            txt: 'fas fa-file-alt text-blue', doc: 'fas fa-file-alt text-blue', docx: 'fas fa-file-alt text-blue',
        };
        return icons[ext] || 'fas fa-file text-blue';
    }

    function escapeHtml(str) {
        var div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    function initParticles() {
        var container = document.getElementById('particles');
        if (!container) return;
        for (var i = 0; i < 40; i++) {
            var p = document.createElement('div');
            var size = Math.random() * 4 + 2;
            p.style.cssText = 'position:absolute;width:' + size + 'px;height:' + size + 'px;background:rgba(99,102,241,' + (Math.random() * 0.3 + 0.1) + ');border-radius:50%;left:' + Math.random() * 100 + '%;top:' + Math.random() * 100 + '%;animation:floatBadge ' + (Math.random() * 6 + 4) + 's ease-in-out infinite ' + Math.random() * 4 + 's;';
            container.appendChild(p);
        }
    }

    function animateStats() {
        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.querySelectorAll('.stat-number').forEach(function (counter) {
                        var target = parseInt(counter.dataset.count);
                        var duration = 2000;
                        var start = performance.now();
                        function update(now) {
                            var elapsed = now - start;
                            var progress = Math.min(elapsed / duration, 1);
                            var eased = 1 - Math.pow(1 - progress, 3);
                            counter.textContent = Math.floor(target * eased);
                            if (progress < 1) requestAnimationFrame(update);
                            else counter.textContent = target;
                        }
                        requestAnimationFrame(update);
                    });
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.5 });
        var el = document.querySelector('.hero-stats');
        if (el) observer.observe(el);
    }

    function setupScrollAnimations() {
        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.style.opacity = '1';
                    entry.target.style.transform = 'translateY(0)';
                }
            });
        }, { threshold: 0.1 });
        document.querySelectorAll('.feature-card, .platform-card, .about-card').forEach(function (el) {
            el.style.opacity = '0';
            el.style.transform = 'translateY(30px)';
            el.style.transition = 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
            observer.observe(el);
        });
    }

    function setupNavbar() {}

    $(document).ready(init);
})();
