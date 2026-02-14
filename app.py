from flask import Flask, render_template, request, jsonify, session
from flask_socketio import SocketIO, emit, join_room, leave_room
import secrets
from datetime import datetime

app = Flask(__name__)
app.config['SECRET_KEY'] = secrets.token_hex(16)
socketio = SocketIO(app, cors_allowed_origins="*")

# Store active users and messages
active_users = {}
chat_history = []
MAX_MESSAGES = 100

@app.route('/')
def index():
    return render_template('index.html')

@socketio.on('connect')
def handle_connect():
    print(f'Client {request.sid} connected')
    emit('connection_response', {'data': 'Connected to server'})

@socketio.on('join')
def on_join(data):
    """Handle user joining the chat"""
    username = data.get('username', 'Anonymous').strip()
    
    if not username:
        username = f"User_{request.sid[:8]}"
    
    # Store user in active users
    active_users[request.sid] = {
        'username': username,
        'joined_at': datetime.now().isoformat()
    }
    
    # Broadcast join message
    join_message = {
        'type': 'notification',
        'message': f'{username} joined the chat',
        'timestamp': datetime.now().isoformat()
    }
    chat_history.append(join_message)
    
    emit('user_joined', {
        'username': username,
        'user_count': len(active_users),
        'chat_history': chat_history[-50:]  # Send last 50 messages
    }, broadcast=True)
    
    print(f'{username} joined. Active users: {len(active_users)}')

@socketio.on('send_message')
def handle_message(data):
    """Handle incoming messages"""
    if request.sid not in active_users:
        return
    
    username = active_users[request.sid]['username']
    message = data.get('message', '').strip()
    
    if not message:
        return
    
    # Create message object
    msg_obj = {
        'type': 'message',
        'username': username,
        'message': message,
        'timestamp': datetime.now().isoformat()
    }
    
    # Store in history (keep only last MAX_MESSAGES)
    chat_history.append(msg_obj)
    if len(chat_history) > MAX_MESSAGES:
        chat_history.pop(0)
    
    # Broadcast to all users
    emit('new_message', msg_obj, broadcast=True)
    print(f'{username}: {message}')

@socketio.on('disconnect')
def handle_disconnect():
    """Handle user disconnection"""
    if request.sid in active_users:
        username = active_users[request.sid]['username']
        del active_users[request.sid]
        
        # Broadcast leave message
        leave_message = {
            'type': 'notification',
            'message': f'{username} left the chat',
            'timestamp': datetime.now().isoformat()
        }
        chat_history.append(leave_message)
        
        emit('user_left', {
            'username': username,
            'user_count': len(active_users)
        }, broadcast=True)
        
        print(f'{username} disconnected. Active users: {len(active_users)}')

@socketio.on('get_active_users')
def handle_get_users():
    """Return list of active users"""
    users = list(active_users.values())
    emit('active_users', {'users': users, 'count': len(users)})

@socketio.on('typing')
def handle_typing(data):
    """Broadcast typing indicator"""
    if request.sid in active_users:
        username = active_users[request.sid]['username']
        emit('user_typing', {'username': username}, broadcast=True, include_self=False)

if __name__ == '__main__':
    print("Starting Chat Server...")
    socketio.run(app, debug=True, host='0.0.0.0', port=5000)