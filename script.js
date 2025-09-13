class MindMapApp {
    constructor() {
        this.canvas = document.getElementById('mindmapCanvas');
        this.contextMenu = document.getElementById('contextMenu');
        this.textEditorModal = document.getElementById('textEditorModal');
        this.nodeText = document.getElementById('nodeText');
        
        this.nodes = [];
        this.connections = [];
        this.selectedNode = null;
        this.isConnecting = false;
        this.connectionStart = null;
        this.nodeCounter = 0;
        
        this.init();
    }
    
    init() {
        this.setupEventListeners();
        this.setupCanvas();
    }
    
    setupEventListeners() {
        // Tool buttons
        document.getElementById('addNodeBtn').addEventListener('click', () => this.addNode());
        document.getElementById('connectBtn').addEventListener('click', () => this.toggleConnectMode());
        document.getElementById('deleteBtn').addEventListener('click', () => this.deleteSelectedNode());
        document.getElementById('downloadBtn').addEventListener('click', () => this.downloadMindMap());
        
        // Template buttons
        document.querySelectorAll('.template-item').forEach(item => {
            item.addEventListener('click', (e) => {
                const template = e.currentTarget.dataset.template;
                this.loadTemplate(template);
            });
        });
        
        // Modal events
        document.getElementById('closeModal').addEventListener('click', () => this.closeModal());
        document.getElementById('cancelEdit').addEventListener('click', () => this.closeModal());
        document.getElementById('saveEdit').addEventListener('click', () => this.saveNodeText());
        
        // Context menu events
        document.querySelectorAll('.context-item').forEach(item => {
            item.addEventListener('click', (e) => {
                const action = e.currentTarget.dataset.action;
                this.handleContextAction(action);
            });
        });
        
        // Close context menu when clicking elsewhere
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.context-menu') && !e.target.closest('.mindmap-node')) {
                this.hideContextMenu();
            }
        });
        
        // Close modal when clicking outside
        this.textEditorModal.addEventListener('click', (e) => {
            if (e.target === this.textEditorModal) {
                this.closeModal();
            }
        });
    }
    
    setupCanvas() {
        this.canvas.addEventListener('click', (e) => {
            if (e.target === this.canvas) {
                this.deselectAllNodes();
                this.hideContextMenu();
            }
        });
    }
    
    addNode(x = null, y = null) {
        const nodeId = `node-${++this.nodeCounter}`;
        const node = document.createElement('div');
        node.className = 'mindmap-node new';
        node.id = nodeId;
        node.innerHTML = '<div class="node-text">New Node</div>';
        
        // Position node
        if (x === null || y === null) {
            const rect = this.canvas.getBoundingClientRect();
            x = rect.width / 2 + Math.random() * 200 - 100;
            y = rect.height / 2 + Math.random() * 200 - 100;
        }
        
        node.style.left = `${x}px`;
        node.style.top = `${y}px`;
        
        // Add event listeners
        this.setupNodeEvents(node);
        
        this.canvas.appendChild(node);
        this.nodes.push({
            id: nodeId,
            element: node,
            x: x,
            y: y,
            text: 'New Node'
        });
        
        // Remove placeholder if it exists
        const placeholder = this.canvas.querySelector('.canvas-placeholder');
        if (placeholder) {
            placeholder.remove();
        }
        
        // Remove new class after animation
        setTimeout(() => {
            node.classList.remove('new');
        }, 300);
        
        this.selectNode(node);
    }
    
    setupNodeEvents(node) {
        let isDragging = false;
        let startX, startY, initialX, initialY;
        let mouseMoveHandler, mouseUpHandler;
        
        // Mouse down - start drag
        node.addEventListener('mousedown', (e) => {
            if (e.button === 0 && !this.isConnecting) { // Left click and not in connection mode
                isDragging = true;
                startX = e.clientX;
                startY = e.clientY;
                
                const rect = node.getBoundingClientRect();
                const canvasRect = this.canvas.getBoundingClientRect();
                initialX = rect.left - canvasRect.left;
                initialY = rect.top - canvasRect.top;
                
                node.classList.add('dragging');
                this.selectNode(node);
                e.preventDefault();
                
                // Add smooth dragging with requestAnimationFrame
                let animationId;
                mouseMoveHandler = (e) => {
                    if (isDragging) {
                        cancelAnimationFrame(animationId);
                        animationId = requestAnimationFrame(() => {
                            const deltaX = e.clientX - startX;
                            const deltaY = e.clientY - startY;
                            
                            const newX = initialX + deltaX;
                            const newY = initialY + deltaY;
                            
                            // Constrain to canvas bounds
                            const canvasRect = this.canvas.getBoundingClientRect();
                            const nodeRect = node.getBoundingClientRect();
                            const constrainedX = Math.max(0, Math.min(newX, canvasRect.width - nodeRect.width));
                            const constrainedY = Math.max(0, Math.min(newY, canvasRect.height - nodeRect.height));
                            
                            node.style.left = `${constrainedX}px`;
                            node.style.top = `${constrainedY}px`;
                            
                            // Update node data
                            const nodeData = this.nodes.find(n => n.element === node);
                            if (nodeData) {
                                nodeData.x = constrainedX;
                                nodeData.y = constrainedY;
                            }
                            
                            this.updateConnections();
                        });
                    }
                };
                
                mouseUpHandler = () => {
                    if (isDragging) {
                        isDragging = false;
                        node.classList.remove('dragging');
                        document.removeEventListener('mousemove', mouseMoveHandler);
                        document.removeEventListener('mouseup', mouseUpHandler);
                    }
                };
                
                document.addEventListener('mousemove', mouseMoveHandler);
                document.addEventListener('mouseup', mouseUpHandler);
            }
        });
        
        // Right click - context menu
        node.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            this.showContextMenu(e, node);
        });
        
        // Double click - edit text
        node.addEventListener('dblclick', () => {
            this.editNodeText(node);
        });
        
        // Click - select node or handle connection
        node.addEventListener('click', (e) => {
            e.stopPropagation();
            
            if (this.isConnecting) {
                this.handleNodeConnection(node);
            } else {
                this.selectNode(node);
            }
        });
    }
    
    selectNode(node) {
        this.deselectAllNodes();
        node.classList.add('selected');
        this.selectedNode = node;
    }
    
    deselectAllNodes() {
        this.nodes.forEach(nodeData => {
            nodeData.element.classList.remove('selected');
        });
        this.selectedNode = null;
    }
    
    toggleConnectMode() {
        this.isConnecting = !this.isConnecting;
        const connectBtn = document.getElementById('connectBtn');
        
        if (this.isConnecting) {
            connectBtn.style.background = '#10b981';
            connectBtn.innerHTML = '<i class="fas fa-times"></i> Cancel Connect';
            this.canvas.style.cursor = 'crosshair';
        } else {
            connectBtn.style.background = '#7c3aed';
            connectBtn.innerHTML = '<i class="fas fa-link"></i> Connect';
            this.canvas.style.cursor = 'default';
            
            // Reset connection state
            if (this.connectionStart) {
                this.connectionStart.classList.remove('connection-source');
                this.connectionStart = null;
            }
            this.hideConnectionHint();
        }
    }
    
    handleNodeConnection(node) {
        if (!this.connectionStart) {
            // First node selected for connection
            this.connectionStart = node;
            node.classList.add('connection-source');
            this.showConnectionHint();
        } else if (this.connectionStart === node) {
            // Same node clicked, deselect
            this.connectionStart.classList.remove('connection-source');
            this.connectionStart = null;
            this.hideConnectionHint();
        } else {
            // Second node selected, create connection
            this.createConnection(this.connectionStart, node);
            this.connectionStart.classList.remove('connection-source');
            this.connectionStart = null;
            this.hideConnectionHint();
        }
    }
    
    showConnectionHint() {
        // Add visual hint that connection mode is active
        this.canvas.style.borderColor = '#10b981';
        this.canvas.style.borderStyle = 'solid';
    }
    
    hideConnectionHint() {
        // Remove visual hint
        this.canvas.style.borderColor = '#cbd5e1';
        this.canvas.style.borderStyle = 'dashed';
    }
    
    createConnection(fromNode, toNode) {
        const connectionId = `connection-${Date.now()}`;
        const fromRect = fromNode.getBoundingClientRect();
        const toRect = toNode.getBoundingClientRect();
        const canvasRect = this.canvas.getBoundingClientRect();
        
        const fromX = fromRect.left + fromRect.width / 2 - canvasRect.left;
        const fromY = fromRect.top + fromRect.height / 2 - canvasRect.top;
        const toX = toRect.left + toRect.width / 2 - canvasRect.left;
        const toY = toRect.top + toRect.height / 2 - canvasRect.top;
        
        // Create a simple div-based connection line
        const connection = document.createElement('div');
        connection.className = 'connection new';
        connection.id = connectionId;
        connection.style.position = 'absolute';
        connection.style.pointerEvents = 'none';
        connection.style.zIndex = '1';
        
        // Calculate line properties
        const length = Math.sqrt(Math.pow(toX - fromX, 2) + Math.pow(toY - fromY, 2));
        const angle = Math.atan2(toY - fromY, toX - fromX) * 180 / Math.PI;
        
        // Create the line element
        const line = document.createElement('div');
        line.className = 'connection-line new';
        line.style.position = 'absolute';
        line.style.left = `${fromX}px`;
        line.style.top = `${fromY}px`;
        line.style.width = `${length}px`;
        line.style.height = '3px';
        line.style.backgroundColor = '#7c3aed';
        line.style.transformOrigin = '0 50%';
        line.style.transform = `rotate(${angle}deg)`;
        line.style.borderRadius = '2px';
        line.style.boxShadow = '0 1px 2px rgba(124, 58, 237, 0.3)';
        
        connection.appendChild(line);
        this.canvas.appendChild(connection);
        
        this.connections.push({
            id: connectionId,
            element: connection,
            from: fromNode.id,
            to: toNode.id
        });
        
        // Update parent node indicator
        this.updateNodeChildrenIndicator(fromNode);
        
        // Remove new class after animation
        setTimeout(() => {
            line.classList.remove('new');
        }, 500);
        
        console.log(`Connection created from ${fromNode.id} to ${toNode.id} at (${fromX}, ${fromY}) -> (${toX}, ${toY})`);
    }
    
    updateNodeChildrenIndicator(node) {
        const nodeId = node.id;
        const childrenCount = this.connections.filter(conn => conn.from === nodeId).length;
        
        // Remove existing indicator
        const existingIndicator = node.querySelector('.children-indicator');
        if (existingIndicator) {
            existingIndicator.remove();
        }
        
        // Add indicator if node has children
        if (childrenCount > 0) {
            const indicator = document.createElement('div');
            indicator.className = 'children-indicator';
            indicator.innerHTML = `<i class="fas fa-sitemap"></i>`;
            indicator.title = `${childrenCount} child${childrenCount > 1 ? 'ren' : ''}`;
            node.appendChild(indicator);
        }
    }
    
    updateConnections() {
        this.connections.forEach(conn => {
            const fromNode = document.getElementById(conn.from);
            const toNode = document.getElementById(conn.to);
            
            if (fromNode && toNode) {
                const fromRect = fromNode.getBoundingClientRect();
                const toRect = toNode.getBoundingClientRect();
                const canvasRect = this.canvas.getBoundingClientRect();
                
                const fromX = fromRect.left + fromRect.width / 2 - canvasRect.left;
                const fromY = fromRect.top + fromRect.height / 2 - canvasRect.top;
                const toX = toRect.left + toRect.width / 2 - canvasRect.left;
                const toY = toRect.top + toRect.height / 2 - canvasRect.top;
                
                const line = conn.element.querySelector('.connection-line');
                if (line) {
                    // Calculate new line properties
                    const length = Math.sqrt(Math.pow(toX - fromX, 2) + Math.pow(toY - fromY, 2));
                    const angle = Math.atan2(toY - fromY, toX - fromX) * 180 / Math.PI;
                    
                    // Update line position and properties
                    line.style.left = `${fromX}px`;
                    line.style.top = `${fromY}px`;
                    line.style.width = `${length}px`;
                    line.style.transform = `rotate(${angle}deg)`;
                }
            }
        });
    }
    
    deleteSelectedNode() {
        if (this.selectedNode) {
            const nodeId = this.selectedNode.id;
            
            // Get parent nodes that will lose children
            const parentNodes = this.connections
                .filter(conn => conn.to === nodeId)
                .map(conn => document.getElementById(conn.from))
                .filter(node => node);
            
            // Remove connections
            this.connections = this.connections.filter(conn => {
                if (conn.from === nodeId || conn.to === nodeId) {
                    conn.element.remove();
                    return false;
                }
                return true;
            });
            
            // Update parent node indicators
            parentNodes.forEach(parentNode => {
                this.updateNodeChildrenIndicator(parentNode);
            });
            
            // Remove node
            this.selectedNode.remove();
            this.nodes = this.nodes.filter(n => n.id !== nodeId);
            this.selectedNode = null;
        }
    }
    
    showContextMenu(e, node) {
        this.contextMenu.style.display = 'block';
        this.contextMenu.style.left = `${e.clientX}px`;
        this.contextMenu.style.top = `${e.clientY}px`;
        this.selectedNode = node;
        
        // Update context menu based on node state
        this.updateContextMenu();
    }
    
    updateContextMenu() {
        const addChildItem = this.contextMenu.querySelector('[data-action="add-child"]');
        if (addChildItem) {
            // Always show add child option when a node is selected
            addChildItem.style.display = 'flex';
        }
    }
    
    hideContextMenu() {
        this.contextMenu.style.display = 'none';
    }
    
    handleContextAction(action) {
        if (!this.selectedNode) return;
        
        switch (action) {
            case 'edit':
                this.editNodeText(this.selectedNode);
                break;
            case 'delete':
                this.deleteSelectedNode();
                break;
            case 'add-child':
                this.addChildNode();
                break;
        }
        
        this.hideContextMenu();
    }
    
    editNodeText(node) {
        const nodeData = this.nodes.find(n => n.element === node);
        if (nodeData) {
            this.nodeText.value = nodeData.text;
            this.textEditorModal.style.display = 'flex';
            this.nodeText.focus();
        }
    }
    
    saveNodeText() {
        if (this.selectedNode) {
            const newText = this.nodeText.value.trim();
            if (newText) {
                const nodeData = this.nodes.find(n => n.element === this.selectedNode);
                if (nodeData) {
                    nodeData.text = newText;
                    this.selectedNode.querySelector('.node-text').textContent = newText;
                }
            }
        }
        this.closeModal();
    }
    
    closeModal() {
        this.textEditorModal.style.display = 'none';
        this.nodeText.value = '';
    }
    
    addChildNode() {
        if (this.selectedNode) {
            const rect = this.selectedNode.getBoundingClientRect();
            const canvasRect = this.canvas.getBoundingClientRect();
            
            // Count existing children to position new child appropriately
            const parentNodeId = this.selectedNode.id;
            const existingChildren = this.connections.filter(conn => conn.from === parentNodeId).length;
            
            // Position child nodes in a fan pattern
            const angle = (existingChildren * 30) * Math.PI / 180; // 30 degrees between children
            const distance = 120;
            const x = rect.left + rect.width / 2 + Math.cos(angle) * distance - canvasRect.left;
            const y = rect.top + rect.height / 2 + Math.sin(angle) * distance - canvasRect.top;
            
            // Store reference to parent node
            const parentNode = this.selectedNode;
            
            this.addNode(x, y);
            
            // Create connection to parent immediately after node is added
            const newNode = this.nodes[this.nodes.length - 1].element;
            this.createConnection(parentNode, newNode);
        }
    }
    
    loadTemplate(templateType) {
        // Clear existing content
        this.clearCanvas();
        
        switch (templateType) {
            case 'basic':
                this.loadBasicTemplate();
                break;
            case 'project':
                this.loadProjectTemplate();
                break;
            case 'brainstorm':
                this.loadBrainstormTemplate();
                break;
        }
    }
    
    clearCanvas() {
        this.nodes.forEach(nodeData => nodeData.element.remove());
        this.connections.forEach(conn => conn.element.remove());
        this.nodes = [];
        this.connections = [];
        this.selectedNode = null;
    }
    
    loadBasicTemplate() {
        const centerX = 300;
        const centerY = 200;
        
        // Add center node
        this.addNode(centerX, centerY);
        const centerNode = this.nodes[0].element;
        centerNode.querySelector('.node-text').textContent = 'Main Topic';
        this.nodes[0].text = 'Main Topic';
        
        // Add branch nodes
        const branches = ['Branch 1', 'Branch 2', 'Branch 3'];
        branches.forEach((text, index) => {
            const angle = (index * 120) * Math.PI / 180;
            const x = centerX + Math.cos(angle) * 150;
            const y = centerY + Math.sin(angle) * 150;
            
            this.addNode(x, y);
            const node = this.nodes[this.nodes.length - 1];
            node.element.querySelector('.node-text').textContent = text;
            node.text = text;
            
            // Connect to center
            this.createConnection(centerNode, node.element);
        });
    }
    
    loadProjectTemplate() {
        const centerX = 300;
        const centerY = 200;
        
        // Add center node
        this.addNode(centerX, centerY);
        const centerNode = this.nodes[0].element;
        centerNode.querySelector('.node-text').textContent = 'Project Name';
        this.nodes[0].text = 'Project Name';
        
        // Add main branches
        const mainBranches = [
            { text: 'Planning', x: 150, y: 100 },
            { text: 'Development', x: 450, y: 100 },
            { text: 'Testing', x: 150, y: 300 },
            { text: 'Deployment', x: 450, y: 300 }
        ];
        
        mainBranches.forEach(branch => {
            this.addNode(branch.x, branch.y);
            const node = this.nodes[this.nodes.length - 1];
            node.element.querySelector('.node-text').textContent = branch.text;
            node.text = branch.text;
            
            this.createConnection(centerNode, node.element);
        });
    }
    
    loadBrainstormTemplate() {
        const centerX = 300;
        const centerY = 200;
        
        // Add center node
        this.addNode(centerX, centerY);
        const centerNode = this.nodes[0].element;
        centerNode.querySelector('.node-text').textContent = 'Brainstorm Topic';
        this.nodes[0].text = 'Brainstorm Topic';
        
        // Add random idea nodes
        const ideas = ['Idea 1', 'Idea 2', 'Idea 3', 'Idea 4', 'Idea 5'];
        ideas.forEach((idea, index) => {
            const angle = Math.random() * 2 * Math.PI;
            const distance = 100 + Math.random() * 100;
            const x = centerX + Math.cos(angle) * distance;
            const y = centerY + Math.sin(angle) * distance;
            
            this.addNode(x, y);
            const node = this.nodes[this.nodes.length - 1];
            node.element.querySelector('.node-text').textContent = idea;
            node.text = idea;
            
            this.createConnection(centerNode, node.element);
        });
    }
    
    downloadMindMap() {
        const data = {
            nodes: this.nodes.map(node => ({
                id: node.id,
                x: node.x,
                y: node.y,
                text: node.text
            })),
            connections: this.connections.map(conn => ({
                from: conn.from,
                to: conn.to
            }))
        };
        
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'mindmap.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new MindMapApp();
});
