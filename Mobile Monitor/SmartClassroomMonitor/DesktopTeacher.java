import javax.swing.*;
import java.awt.*;
import java.io.*;
import java.net.*;
import java.util.*;

public class DesktopTeacher {
    private static Set<String> students = new LinkedHashSet<>();
    private static DefaultListModel<String> listModel = new DefaultListModel<>();
    private static String roomPin = String.format("%06d", new Random().nextInt(1000000));

    public static void main(String[] args) {
        JFrame frame = new JFrame("Smart Classroom Monitor - Teacher Dashboard");
        frame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        frame.setSize(400, 500);
        frame.setLayout(new BorderLayout(10, 10));

        // Header
        JPanel header = new JPanel(new GridLayout(2, 1));
        header.setBackground(new Color(98, 0, 238));
        JLabel labelPinTitle = new JLabel("ROOM PIN", SwingConstants.CENTER);
        labelPinTitle.setForeground(Color.WHITE);
        JLabel labelPin = new JLabel(roomPin, SwingConstants.CENTER);
        labelPin.setFont(new Font("Arial", Font.BOLD, 48));
        labelPin.setForeground(Color.WHITE);
        header.add(labelPinTitle);
        header.add(labelPin);

        // Student List
        JList<String> studentList = new JList<>(listModel);
        studentList.setFont(new Font("Arial", Font.PLAIN, 18));
        JScrollPane scrollPane = new JScrollPane(studentList);

        // Footer
        JLabel statusLabel = new JLabel("Waiting for students...", SwingConstants.CENTER);
        statusLabel.setBorder(BorderFactory.createEmptyBorder(10, 10, 10, 10));

        frame.add(header, BorderLayout.NORTH);
        frame.add(scrollPane, BorderLayout.CENTER);
        frame.add(statusLabel, BorderLayout.SOUTH);

        frame.setVisible(true);

        // Start Server Thread
        new Thread(() -> {
            try (ServerSocket serverSocket = new ServerSocket(8888)) {
                while (true) {
                    try (Socket client = serverSocket.accept();
                         BufferedReader in = new BufferedReader(new InputStreamReader(client.getInputStream()))) {
                        String message = in.readLine();
                        if (message != null && message.startsWith("JOIN|")) {
                            String[] parts = message.split("\\|");
                            if (parts.length == 3 && parts[1].equals(roomPin)) {
                                String name = parts[2];
                                if (!students.contains(name)) {
                                    students.add(name);
                                    SwingUtilities.invokeLater(() -> {
                                        listModel.addElement(name);
                                        statusLabel.setText("Total Students: " + students.size());
                                    });
                                }
                            }
                        }
                    } catch (Exception e) {
                        System.out.println("Error handling client: " + e.getMessage());
                    }
                }
            } catch (Exception e) {
                JOptionPane.showMessageDialog(frame, "Could not start server: " + e.getMessage());
            }
        }).start();
        
        System.out.println("Teacher Dashboard running. Room Code: " + roomPin);
    }
}
