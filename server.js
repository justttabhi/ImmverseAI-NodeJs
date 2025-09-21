import express from 'express';
import cors from 'cors';
import { Low } from 'lowdb';
import { JSONFile } from 'lowdb/node';

const app = express();
const port = 4000;


const adapter = new JSONFile('db.json');
const db = new Low(adapter, { users: [], tasks: [] });

async function startServer() {
  await db.read();
  db.data ||= {};
  db.data.users ||= [];
  db.data.tasks ||= [];
  await db.write();

  app.use(cors());
  app.use(express.json());

  
  app.get('/api/all-users', async (req, res) => {
    await db.read();
    res.json(db.data.users);
  });


  app.post('/api/create-user', async (req, res) => {
    const { name, username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const exists = db.data.users.find(u => u.username === username);
    if (exists) {
      return res.status(409).json({ error: 'Username already exists' });
    }

    const newUser = { name, username, password };
    db.data.users.push(newUser);
    await db.write();

    res.status(201).json(newUser);
  });

  
  app.post('/api/user-login', async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    await db.read();

    const user = db.data.users.find(u => u.username === username && u.password === password);
    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    res.status(200).json({ message: 'Login successful', user });
  });

  app.get('/api/tasks', async (req, res) => {
    await db.read();
    res.json(db.data.tasks || []);
  });

  
  app.post('/api/create-task', async (req, res) => {
    const {
      title,
      description,
      dueDate,
      priority,
      assignedTo,
      dependsOn,
      isComplete
    } = req.body;

    if (!title || !description || !dueDate || !assignedTo) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const newTask = {
      id: Date.now(),
      title,
      description,
      dueDate,
      priority: priority || 'low',
      assignedTo,
      dependsOn: dependsOn || null,
      isComplete: isComplete || false
    };

    db.data.tasks.push(newTask);
    await db.write();

    res.status(201).json(newTask);
  });

  
  app.put('/api/update-task/:id', async (req, res) => {
    await db.read();
    const taskId = parseInt(req.params.id);
    const taskIndex = db.data.tasks.findIndex(task => task.id === taskId);

    if (taskIndex === -1) {
      return res.status(404).json({ error: 'Task not found' });
    }

    const updatedTask = { ...db.data.tasks[taskIndex], ...req.body };
    db.data.tasks[taskIndex] = updatedTask;
    await db.write();

    res.status(200).json(updatedTask);
  });

  
  app.delete('/api/delete-task/:id', async (req, res) => {
    await db.read();
    const taskId = parseInt(req.params.id);

   
    const isDependency = db.data.tasks.some(task => task.dependsOn == taskId);
    if (isDependency) {
      return res.status(400).json({ error: 'Cannot delete. Task is a dependency for another task.' });
    }

    const initialLength = db.data.tasks.length;
    db.data.tasks = db.data.tasks.filter(task => task.id !== taskId);

    if (db.data.tasks.length === initialLength) {
      return res.status(404).json({ error: 'Task not found' });
    }

    await db.write();
    res.status(200).json({ message: 'Task deleted successfully' });
  });

  app.patch('/api/complete-task/:id', async (req, res) => {
    await db.read();
    const taskId = parseInt(req.params.id);
    const task = db.data.tasks.find(t => t.id === taskId);

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    if (task.isComplete) {
      return res.status(400).json({ message: 'Task is already completed' });
    }

    if (task.dependsOn) {
      const depTask = db.data.tasks.find(t => t.id === parseInt(task.dependsOn));
      if (depTask && !depTask.isComplete) {
        return res.status(400).json({ error: 'Cannot complete task. Dependency is not completed.' });
      }
    }

    task.isComplete = true;
    await db.write();

    res.status(200).json({ message: 'Task marked as completed', task });
  });

  app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
  });
}

startServer();
